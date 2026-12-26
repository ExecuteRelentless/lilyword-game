// How a room reaches the other phones. open(code) answers with a link; nothing of this loads until a room is opened.
const tabs = location.hostname === '127.0.0.1' && new URLSearchParams(location.search).get('net') === 'tabs';
export const open = async (code) => (await import(tabs ? './tabs.js' : './relay.js')).open(code);
