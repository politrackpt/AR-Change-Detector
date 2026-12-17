import path from "path";
import { XMLFile } from "./models.js";

export function hashFilePath(xmlFile: XMLFile, dataDir: string, ): string {
    return path.join(dataDir, xmlFile.resourceName, `${xmlFile.filename.slice(xmlFile.resourceName.length)}_hash.txt`);
}