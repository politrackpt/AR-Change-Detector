export interface Resource {
    url: string;
    title: string
}

export interface Legislature {
    url: string;
    name: string; // e.g., "Pasta XVII Legislatura"
}

export interface XMLFile {
    url: string;
    filename: string;
    resourceName: string;
    legislatureName: string;
}

export interface ChangeDetectionResult {
    hasChanged: boolean;
    currentHash: string;
    previousHash?: string;
    timestamp: string;
}

export interface XMLFileChangeResult {
    xmlFile: XMLFile;
    changeResult: ChangeDetectionResult;
}

export interface ChangeReport {
    [resourceName: string]: {
        [legislatureRomanNumeral: string]: string;
    };
}