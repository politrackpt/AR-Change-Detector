import { firefox, type Page } from 'playwright';
import * as fs from 'fs';
import * as crypto from 'crypto';
import * as path from 'path';
import type {
    Resource,
    Legislature,
    XMLFile,
    XMLFileChangeResult,
    ChangeDetectionResult,
    ChangeReport,
} from './models.js';
import { hashFilePath } from './utils.js';

export class XMLChangeDetector {
    private baseUrl: string;
    private dataDir: string;
    private resourceNames: string[];
    private legislatureFilter: string[];
    private currentLegislature: boolean = false;

    constructor(baseUrl: string, resourceNames: string[] = [], dataDir: string = './data', legislatureFilter: string[] = [], currentLegislature: boolean = false) {
        this.baseUrl = baseUrl;
        this.resourceNames = resourceNames;
        this.dataDir = dataDir;
        this.legislatureFilter = legislatureFilter;
        this.currentLegislature = currentLegislature;
        
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }
    }

    private async discoverResources(page: Page): Promise<Resource[]> {
        await page.goto(this.baseUrl, { waitUntil: 'networkidle', timeout: 120000 });
        
        console.log(`Discovering resources: ${this.baseUrl}`);
        
        const resourceElements = await page.$$eval('a[title="Recursos"]', links =>
            links.map(link => ({
                href: link.getAttribute('href') || '',
                title: (link.getAttribute('href') || '').split("/")[3] || ''
            }))
        );
        
        console.log(`Found ${resourceElements.length} resources`);
        
        const resources: Resource[] = resourceElements.map(element => {
            let url = element.href;
            if (url && !url.startsWith('http')) {
                url = new URL(url, this.baseUrl).toString();
            }
            
            return {
                url,
                title: element.title
            };
        });
        
        const filteredResources = this.resourceNames.length > 0 
            ? resources.filter(resource => {
                // Extract resource name from URL path like "/Cidadania/Paginas/DA<name>.aspx"
                const urlPath = resource.url.split('/').pop() || '';
                const match = urlPath.match(/^DA(.+)\.aspx$/);
                if (match) {
                    const resourceName = match[1];
                    return this.resourceNames.includes(resourceName);
                }
                return false;
            })
            : resources;
        
        console.log(`Selected ${filteredResources.length} resources`);
        
        return filteredResources;
    }

    private async discoverLegislatures(page: Page, resource: Resource): Promise<Legislature[]> {
        await page.goto(resource.url, { waitUntil: 'networkidle', timeout: 120000 });
        
        let legislatureElements = await page.$$eval('a', links =>
            links.filter(link => {
                const title = link.getAttribute('title') || '';
                const href = link.getAttribute('href') || '';

                return /^Pasta [A-Z]+ Legislatura$/.test(title) && href;
            }).map(link => ({
                href: link.getAttribute('href') || '',
                text: link.textContent?.trim() || '',
                title: link.getAttribute('title') || ''
            }))
        );
        
        if (this.currentLegislature) {
            legislatureElements = legislatureElements[0] ? [legislatureElements[0]] : [];
        }

        const legislatures: Legislature[] = legislatureElements.map(element => {
            let url = element.href;
            if (url && !url.startsWith('http')) {
                url = new URL(url, resource.url).toString();
            }
            
            const name = element.title || element.text;
            
            return {
                url,
                name
            };
        });
        
        const filteredLegislatures = this.legislatureFilter.length > 0 
            ? legislatures.filter(legislature => {
                // Extract Roman numeral from legislature name (e.g., "Pasta XV Legislatura" -> "XV")
                const romanNumeralMatch = legislature.name.match(/\b([IVX]+)\b/);
                const romanNumeral = romanNumeralMatch ? romanNumeralMatch[1] : legislature.name;
                return this.legislatureFilter.includes(romanNumeral);
            })
            : legislatures;
        
        return filteredLegislatures;
    }

    private async discoverXMLFiles(page: Page, legislature: Legislature, resourceName: string): Promise<XMLFile[]> {
        await page.goto(legislature.url, { waitUntil: 'networkidle', timeout: 120000 });
        
        const xmlElements = await page.$$eval('a', links =>
            links.filter(link => {
                const href = link.getAttribute('href') || '';
                const title = link.getAttribute('title') || '';
                return href.includes('.xml') || title.includes('.xml');
            }).map(link => ({
                href: link.getAttribute('href') || '',
                title: link.getAttribute('title') || '',
                text: link.textContent?.trim() || ''
            }))
        );
        
        const xmlFiles: XMLFile[] = xmlElements.map(element => {
            let url = element.href;
            if (url && !url.startsWith('http')) {
                url = new URL(url, legislature.url).toString();
            }
            
            const filename = element.title || element.text || url.split('/').pop() || 'unknown.xml';
            return {
                url,
                filename,
                resourceName,
                legislatureName: legislature.name
            };
        });
        
        return xmlFiles;
    }

    private async detectXMLFileChanges(xmlFile: XMLFile): Promise<ChangeDetectionResult> {
        console.log(`Checking XML file: ${xmlFile.filename}`);
        
        const response = await fetch(xmlFile.url, { signal: AbortSignal.timeout(120000) });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status} downloading ${xmlFile.url}`);
        }
        if (!response.body) {
            throw new Error(`Failed to download XML content from ${xmlFile.url}`);
        }

        const hash = crypto.createHash('sha256');
        const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
        let hasContent = false;
        const reader = response.body.getReader();
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            hasContent ||= value.length > 0;
            hash.update(decoder.decode(value, { stream: true }));
        }
        if (!hasContent) {
            throw new Error(`Failed to download XML content from ${xmlFile.url}`);
        }
        hash.update(decoder.decode());
        const currentHash = hash.digest('hex');
        
        const hashFile = hashFilePath(xmlFile, this.dataDir);
        
        let previousHash: string | undefined;
        let hasChanged = true;
        
        if (fs.existsSync(hashFile)) {
            previousHash = fs.readFileSync(hashFile, 'utf8').trim();
            hasChanged = currentHash !== previousHash;
        }
        
        if (hasChanged) {
            console.log(`Changed: ${xmlFile.filename}`);
        } else {
            console.log(`Unchanged: ${xmlFile.filename}`);
        }
        
        return {
            hasChanged,
            currentHash,
            previousHash,
            timestamp: new Date().toISOString()
        };
    }

    private async processLegislature(page: Page, legislature: Legislature, resourceName: string, results: XMLFileChangeResult[]): Promise<boolean> {
        console.log(`Processing legislature: ${legislature.name}`);
        let xmlFiles: XMLFile[];
        try {
            xmlFiles = await this.discoverXMLFiles(page, legislature, resourceName);
        } catch (error) {
            console.error(`Error checking legislature ${legislature.name}:`, error);
            return false;
        }

        let succeeded = true;
        for (const xmlFile of xmlFiles) {
            try {
                const changeResult = await this.detectXMLFileChanges(xmlFile);
                results.push({ xmlFile, changeResult });
            } catch (error) {
                console.error(`Error checking XML file ${xmlFile.filename}:`, error);
                succeeded = false;
            }
        }
        return succeeded;
    }

    private async processResource(page: Page, resource: Resource, results: XMLFileChangeResult[]): Promise<boolean> {
        console.log(`Processing resource: ${resource.title}`);
        let legislatures: Legislature[];
        try {
            legislatures = await this.discoverLegislatures(page, resource);
        } catch (error) {
            console.error(`Error checking resource ${resource.title}:`, error);
            return false;
        }

        const resourceName = resource.title.replace('DA', '').replace('.aspx', '');
        let succeeded = true;
        for (const legislature of legislatures) {
            if (!await this.processLegislature(page, legislature, resourceName, results)) {
                succeeded = false;
            }
        }
        return succeeded;
    }

    private async collectChanges(page: Page): Promise<XMLFileChangeResult[]> {
        const resources = await this.discoverResources(page);
        const results: XMLFileChangeResult[] = [];
        let succeeded = true;
        for (const resource of resources) {
            if (!await this.processResource(page, resource, results)) {
                succeeded = false;
            }
        }

        if (!succeeded) {
            throw new Error('Change detection failed; hashes were not updated');
        }
        return results;
    }

    private persistChanges(results: XMLFileChangeResult[]): void {
        this.generateChangeReport(results);
        for (const { xmlFile, changeResult } of results) {
            if (changeResult.hasChanged) {
                const hashFile = hashFilePath(xmlFile, this.dataDir);
                fs.mkdirSync(path.dirname(hashFile), { recursive: true });
                fs.writeFileSync(hashFile, changeResult.currentHash);
            }
        }
    }

    async detectAllChanges(): Promise<XMLFileChangeResult[]> {
        const browser = await firefox.launch();
        try {
            const page = await browser.newPage();
            const results = await this.collectChanges(page);
            this.persistChanges(results);

            return results;
            
        } finally {
            await browser.close();
        }
    }

    private generateChangeReport(results: XMLFileChangeResult[]): void {
        const changedResults = results.filter(r => r.changeResult.hasChanged);
        const reportPath = path.join(this.dataDir, 'change-report.json');

        if (changedResults.length === 0) {
            fs.writeFileSync(reportPath, JSON.stringify({}, null, 2));
            return;
        }

        const changeReport: ChangeReport = {};
        
        for (const result of changedResults) {
            const resourceName = result.xmlFile.resourceName;
            const legislatureName = result.xmlFile.legislatureName;
            const xmlUrl = result.xmlFile.url;
            
            const romanNumeralMatch = legislatureName.match(/\b([IVX]+)\b/);
            const romanNumeral = romanNumeralMatch ? romanNumeralMatch[1] : legislatureName;
            
            const resourceKey = resourceName.toLowerCase();
            
            if (!changeReport[resourceKey]) {
                changeReport[resourceKey] = {};
            }
            
            // Store the XML URL for this legislature (will overwrite if multiple files for same legislature)
            changeReport[resourceKey][romanNumeral] = xmlUrl;
        }

        fs.writeFileSync(reportPath, JSON.stringify(changeReport, null, 2));
    }
}
