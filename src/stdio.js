#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createKakeawaseMcpServer } from './mcp.js';

const server = createKakeawaseMcpServer();
const transport = new StdioServerTransport();
await server.connect(transport);
