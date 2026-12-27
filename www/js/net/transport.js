// How a room reaches the other phones. open(code, { low }) answers with a link, low asks for an id that makes you the host; nothing of this loads until a room is opened.
const tabs = location.hostname === '127.0.0.1' && new URLSearchParams(location.search).get('net') === 'tabs';
export const open = async (code, how) => (await import(tabs ? './tabs.js' : './relay.js')).open(code, how);
