type skipsType = { path: string; reason: string }[];
type linkDataType = { id: string; video: boolean };
type categoryDataType = { name: string; type: "category" | "sub-category"; data: dataArrayType };
type onlySubCategoryDataType = categoryDataType & { type: "sub-category" };
type dataArrayType = (linkDataType | categoryDataType)[];
type dataArrayFileType = (linkDataType | onlySubCategoryDataType)[];

import { obsidianVault } from "../bookmarks.json";
const { directory, converter } = obsidianVault;
import { readFile, writeFile, readdir } from "node:fs/promises";

let skips: skipsType = [];
const tweetLinkRegex = /^https?:\/\/(?:x|twitter)\.com\/[a-zA-Z0-9_]+\/status\/(\d+)(?:\/(video)\/[1-4])?(?:\?.*)?$/i;
const titleRegex = /^(.+):$/;

async function handleFolder(folderPath: string): Promise<dataArrayType> {
    const children = await readdir(folderPath, { withFileTypes: true });
    let returnData: dataArrayType = [];
    for (const child of children) {
        const path = `${folderPath}/${child.name}`;
        if (child.isDirectory()) {
            returnData.push({
                name: child.name,
                type: "category",
                data: await handleFolder(path)
            });
        } else if (child.isFile()) {
            const data = await handleFile(path);
            returnData = [...returnData, ...data];
        } else {
            skips.push({ path: `${path}`, reason: "Unknown file type" });
        }
    }
    return returnData;
}

async function handleFile(filePath: string): Promise<dataArrayFileType> {
    const content = await readFile(filePath, "utf-8");
    const lines = content.trim().split(/\r?\n/).map(line => line.trim()).filter(line => line !== "");
    let data: dataArrayFileType = [];
    if (lines.length % 2 === 0 && titleRegex.test(lines[0])) {
        for (let i = 0; i < lines.length; i += 2) {
            const titleMatch = lines[i].match(titleRegex);
            if (!titleMatch) {
                skips.push({ path: filePath, reason: `Invalid title format at line ${i + 1} and title ${lines[i]}` });
                continue;
            }
            const title = titleMatch[1];
            const linkData = handleLink(lines[i + 1], filePath, i + 1);
            const subCategory = (data as onlySubCategoryDataType[]).find(d => d.name === title);
            if (!linkData) continue;
            if (subCategory) {
                subCategory.data.push(linkData);
            } else {
                data.push({
                    name: title,
                    type: "sub-category",
                    data: [linkData]
                });
            }
        }
    } else {
        for (let i = 0; i < lines.length; i++) {
            const linkData = handleLink(lines[i], filePath, i);
            if (linkData) data.push(linkData);
        }
    }
    return data;
}

function handleLink(link: string, filePath: string, lineNumber: number): linkDataType | null {
    const match = link.match(tweetLinkRegex);
    if (match) {
        return ({ id: match[1], video: match[2] !== undefined });
    } else {
        skips.push({ path: filePath, reason: `Invalid tweet link at line ${lineNumber + 1}` });
        return null;
    }
}

export default async function obsidianVaultConverter(append: boolean = false): Promise<skipsType | void> {
    try {
        const data = await handleFolder(directory);
        if(append){
            const existingData = await readFile("src/data/bookmarks.json", "utf-8");
            const jsonData = JSON.parse(existingData).obsidianVault.data as dataArrayType;
            for(const item of data){
                if(!('type' in item)){
                    jsonData.push(item);
                    continue;
                }
                const existingCategory = (jsonData as categoryDataType[]).find(d => d.name === item.name);
                if(!existingCategory){
                    jsonData.push(item);
                    continue;
                }
                existingCategory.data = [...existingCategory.data, ...item.data];
            }
            await writeFile("src/data/bookmarks.json", JSON.stringify({ obsidianVault: { directory, converter, data: jsonData } }));
        } else {
            await writeFile("src/data/bookmarks.json", JSON.stringify({ obsidianVault: { directory, converter, data } }));
        }
        return skips;
    } catch (e) {
        console.error(`Obsidian vault converter error: ${e}`);
    }
}