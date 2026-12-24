// The world and saved journeys keep full precision. Convert once at the
// interface so previewing a size never compounds rounding errors.
const rounded=new Intl.NumberFormat('en-US',{maximumFractionDigits:1});
export const num=n=>n>0&&n<.05?'<0.1':rounded.format(n);
export const inch=25.4,foot=304.8,mile=1609344;
const spans=[
 [mile*1e12,'trillion mi'],[mile*1e9,'billion mi'],[mile*1e6,'million mi'],
 [mile,'mi'],[foot,'ft'],[inch,'in'],[inch/1000,'thou'],[inch/1e6,'µin']
];
export function imperial(mm){
 if(!mm)return ['0','ft'];
 const a=Math.abs(mm);
 const [length,unit]=a<inch&&a>=inch*.1?spans[5]:spans.find(([cut])=>a>=cut)||spans[7];
 return [num(mm/length),unit]
}
export const measureMM=mm=>imperial(mm).join(' ');
export const meters=m=>measureMM(m*1000);
export const bodyText=measureMM;
export const speedText=mm=>mm>=foot?num(mm/foot)+' ft/s':!mm?'0 ft/s':measureMM(mm)+'/s';
