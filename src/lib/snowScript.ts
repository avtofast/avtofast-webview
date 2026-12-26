// Apart from lib/snow.ts because the layout, a server component, needs it.

export const SNOW_KEY = 'avtofast_snow';

// Runs in <head> before the first paint, so the snow falls from the very first
// frame and never flashes for a learner who turned it off. <html data-snow> is
// "on" or "off" in winter and absent the rest of the year.
export const SNOW_SCRIPT = `(function(){var m=new Date().getMonth(),v='on';if(m!==11&&m>1)return;try{if(localStorage.getItem('${SNOW_KEY}')==='off')v='off'}catch(e){}document.documentElement.setAttribute('data-snow',v)})()`;
