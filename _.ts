import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { promises as fs } from 'fs';
import * as path from 'path';

dotenv.config();

const schemaDir = path.resolve(__dirname, 'src/model/schema/asyncapi');
const outputFile = path.resolve(__dirname, 'asyncapi-doc.json');

function extractPayloadFromClass(cls: any): Record<string, any> {
    if (typeof cls !== 'function') return {};

    const prototype = cls.prototype;
    const rawProps = Reflect.getMetadata('swagger/apiModelProperties', prototype) || {};
    const result: Record<string, any> = {};

    for (const key of Object.keys(rawProps)) {
        const meta = rawProps[key];

        if (meta?.example !== undefined) {
            result[key] = meta.example;
        } else if (meta?.default !== undefined) {
            result[key] = meta.default;
        } else if (meta?.type && typeof meta.type === 'function' && meta.type !== Object) {
            result[key] = extractPayloadFromClass(meta.type);
        } else {
            result[key] = null;
        }
    }

    return result;
}


function normalizePayload(cls: any): any {
    if (typeof cls !== 'function') return {};
    return extractPayloadFromClass(cls);
}

async function getOperations(): Promise<any[]> {
    const operations: any[] = [];
    const files: string[] = [];

    async function walk(dir: string) {
        const entries = await fs.readdir(dir, { withFileTypes: true });

        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                await walk(fullPath);
            } else if (
                entry.name.endsWith('.schema.ts') &&
                !entry.name.includes('.test')
            ) {
                files.push(fullPath);
            }
        }
    }

    await walk(schemaDir);

    for (const file of files) {
        try {
            const mod = await import(file);
            for (const exp in mod) {
                const val = mod[exp];
                if (val?.channel && val?.message) {
                    operations.push(val);
                }
            }
        } catch (err: any) {
            console.warn(`Skipping ${file}: ${err.message}`);
        }
    }

    return operations;
}


async function generateDoc() {
    const operations = await getOperations();

    const channels: Record<string, any> = {};
    for (const op of operations) {
        const messageName = op.message.name;
        const payloadClass = op.message.payload;
        const payload = normalizePayload(payloadClass);

        channels[op.channel] = {
            subscribe: {
                summary: op.description,
                message: {
                    name: messageName,
                    payload,
                },
            },
        };
    }

    const doc = {
        asyncapi: '2.6.0',
        info: {
            title: 'Websocket Service',
            version: '1.0.0',
        },
        servers: {
            'ws-server': {
                url: 'wss://ws.x-chess.dev:443/ws',
                protocol: 'wss',
                description: 'Websocket Server',
            },
        },
        channels,
    };

    await fs.writeFile(outputFile, JSON.stringify(doc, null, 2), 'utf-8');
    console.log( outputFile);
}


generateDoc().catch(console.error);
