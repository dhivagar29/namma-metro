// Cap actual pixels on high-DPI phones and 4K screens independently of CSS layout.
export function resolution(width:number,height:number,density:number,mobile:boolean) {
 return Math.min(density,mobile?1.6:1.5,Math.sqrt((mobile?950000:2240000)/Math.max(1,width*height)));
}
export function adjustQuality(scale:number,frameMs:number) {
 // Hysteresis prevents quality thrashing around 30 and 60 Hz.
 if(frameMs>38)return Math.max(.6,scale-(frameMs>60?.2:.1));
 if(frameMs<22)return Math.min(1,scale+.05);
 return scale;
}

// Smooth the distance between 50 Hz physics ticks on 60/90/120 Hz displays.
// The next fixed step remains authoritative, even on a long or dropped frame.
export function displayDistance(position:number,speed:number,sinceStepMs:number) {
 return position + speed*Math.max(0,Math.min(20,sinceStepMs))*.001;
}
