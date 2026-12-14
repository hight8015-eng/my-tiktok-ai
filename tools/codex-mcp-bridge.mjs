import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';

const codex = 'C:/Users/hight/AppData/Roaming/npm/node_modules/@openai/codex/bin/codex.js';
const project = 'E:/Claude Animate';
const tools = [{
  name: 'codex',
  description: 'Ask Codex to analyze the Claude Animate project in read-only mode.',
  inputSchema: {
    type: 'object',
    properties: {prompt: {type: 'string', minLength: 1}},
    required: ['prompt'],
    additionalProperties: false
  }
}];

function runCodex(prompt) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [
      codex, 'exec', '--sandbox', 'read-only', '--ephemeral',
      '--cd', project, '--color', 'never', '-'
    ], {windowsHide: true});
    let output = '';
    let diagnostics = '';
    child.stdout.setEncoding('utf8').on('data', chunk => { output += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => {
      diagnostics = (diagnostics + chunk).slice(-4000);
    });
    child.stdin.on('error', reject);
    child.once('error', reject);
    child.once('close', code => {
      if (code === 0) resolve(output.trim());
      else reject(new Error(`Codex exited with code ${code}.\n${diagnostics}`));
    });
    child.stdin.end(prompt);
  });
}

function send(message) {
  process.stdout.write(JSON.stringify({jsonrpc: '2.0', ...message}) + '\n');
}

async function handle(line) {
  let request;
  try {
    request = JSON.parse(line);
  } catch {
    send({id: null, error: {code: -32700, message: 'Invalid JSON'}});
    return;
  }
  if (!request || !Object.hasOwn(request, 'id')) return;
  const {id, method, params} = request;
  let result;
  switch (method) {
    case 'initialize':
      result = {
        protocolVersion: ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'].includes(params?.protocolVersion)
          ? params.protocolVersion : '2025-06-18',
        capabilities: {tools: {}},
        serverInfo: {name: 'codex-animate-bridge', version: '1.0.0'}
      };
      break;
    case 'ping':
      result = {};
      break;
    case 'tools/list':
      result = {tools};
      break;
    case 'tools/call':
      if (params?.name !== 'codex' || typeof params?.arguments?.prompt !== 'string' ||
          !params.arguments.prompt.trim()) {
        send({id, error: {code: -32602, message: 'Expected codex with a nonempty prompt'}});
        return;
      }
      try {
        result = {content: [{type: 'text', text: await runCodex(params.arguments.prompt)}]};
      } catch (error) {
        result = {isError: true, content: [{type: 'text', text: error.message}]};
      }
      break;
    default:
      send({id, error: {code: -32601, message: 'Method not found'}});
      return;
  }
  send({id, result});
}

const input = createInterface({input: process.stdin});
input.on('line', line => { void handle(line); });
