// A regular subdivision of [1,6], using that 1/x is decreasing.
const slider = document.querySelector('#n');
function draw() {
  const n = Number(slider.value), h = 5/n;
  const x = t => 37 + (t-1)*67;
  const y = t => 185 - t*155;
  let lower = 0, upper = 0, svg = '';
  for (let i=0; i<n; i++) {
    const a=1+i*h, b=a+h;
    lower += h/b;
    upper += h/a;
    const rect = (v,w,fill,border) =>
      '<rect x="'+x(a)+'" width="'+(x(b)-x(a))+'" y="'+y(w)+'" height="'+(y(v)-y(w))+'" fill="'+fill+'" stroke="'+border+'" stroke-width="1"/>';
    svg += rect(1/b,1/a,'#FFC3EA','#C7699D') + rect(0,1/b,'#91CDFF','#397FBE');
  }
  svg += '<path d="M37 12V185H390" fill="none" stroke="#39445b" stroke-width="1.5"/>';
  for (let i=1;i<=6;i++) svg += '<text x="'+x(i)+'" y="206" text-anchor="middle">'+i+'</text>';
  svg += '<text x="20" y="36">1</text><text x="385" y="203" font-style="italic">x</text>';
  let path = 'M';
  for(let i=0;i<=250;i++) path += x(1+i/50)+','+y(1/(1+i/50))+' ';
  svg += '<path d="'+path+'" stroke="#152743" fill="none" stroke-width="3"/>';
  svg += '<text x="183" y="114" font-style="italic" font-size="21">1/x</text>';
  document.querySelector('#plot').innerHTML = svg;
  document.querySelector('#count').value = n;
  const fmt = v => v.toFixed(3).replace('.',',');
  // Round the bounds outwards so the displayed inequalities stay true.
  document.querySelector('#bounds').innerHTML = '<span class="lower">'+fmt(Math.floor(lower*1000)/1000)+
    '</span> ≤ log 6 ≤ <span class="upper">'+fmt(Math.ceil(upper*1000)/1000)+'</span>';
}
if (slider) {
  slider.addEventListener('input',draw);
  draw();
}
