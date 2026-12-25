const at = location.origin, mcp = at + '/mcp';
const put = (id, text) => (document.getElementById(id).textContent = text);
document.querySelector('.mcp').textContent = mcp;
put('ask', `Build me a custom connector for this MCP server: ${mcp}\nIt uses HTTP. Finding shops needs no login. If I give you a key, send it as a bearer token.`);
put('cc', `claude mcp add --transport http save-some-cash ${mcp}`);
put('json', JSON.stringify({ mcpServers: { 'save-some-cash': { type: 'http', url: mcp } } }, null, 2));
put('curl', `curl ${at}/api/v1/find_shops \\\n  -H 'content-type: application/json' \\\n  -d '{"product": "iPhone 16 128 GB", "area": "Koramangala, Bengaluru"}'`);
for (const pre of document.querySelectorAll('pre')) {
  const b = Object.assign(document.createElement('button'), { className: 'copy', textContent: 'Copy' });
  b.onclick = async () => { await navigator.clipboard.writeText(pre.querySelector('code').textContent); b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1500); };
  pre.append(b);
}
