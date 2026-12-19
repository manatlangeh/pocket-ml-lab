const find = selector => document.querySelector(selector)
function render(target, rows, empty) {
  const panel = find(target)
  panel.textContent = rows.length ? '' : empty
  for (const {label,hex,share} of rows) {
    const row = document.createElement('div')
    const percentage = document.createElement('span')
    percentage.textContent = Math.round(share*100)+'%'
    const bar = document.createElement('i')
    if (hex) bar.style.background = hex
    else bar.style.width = share*100+'%'
    row.append(percentage,label || hex,bar)
    panel.append(row)
  }
}
function predict() {
  const data = {}
  for (const field of document.querySelectorAll('details textarea'))
    data[field.parentNode.firstChild.textContent] = field.value
  render('#scores',classify(data,find('#message').value),'No matching words. Try “password reset” or add examples.')
}
for (const field of document.querySelectorAll('textarea')) field.oninput = predict
predict()

const canvas = find('canvas')
const ctx = canvas.getContext('2d')
function analyze() {
  const data = ctx.getImageData(0,0,canvas.width,canvas.height).data
  const points = []
  for (let i=0; i<data.length; i+=4)
    if (data[i+3]) points.push([data[i],data[i+1],data[i+2]])
  render('#colors',palette(points,Number(find('select').value)),'No visible pixels.')
}
ctx.fillStyle = '#ffbe92'
ctx.fillRect(0,0,240,120)
ctx.fillStyle = '#fff4c9'
ctx.beginPath()
ctx.arc(160,42,26,0,2*Math.PI)
ctx.fill()
for (const [layer,color] of ['#b86260','#673e58','#193a48'].entries()) {
  ctx.fillStyle = color
  for (let x=0; x<240; x++)
    ctx.fillRect(x,60+layer*21+14*Math.sin(x/36+layer*2),1,120)
}
analyze()
find('select').onchange = analyze
find('input').onchange = async event => {
  const file = event.target.files[0]
  if (!file) return
  try {
    const image = await createImageBitmap(file)
    if (file !== event.target.files[0]) return image.close()
    const scale = Math.min(240/image.width,200/image.height)
    canvas.width = Math.max(1,Math.round(image.width*scale))
    canvas.height = Math.max(1,Math.round(image.height*scale))
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    image.close()
    analyze()
  } catch {
    find('#colors').textContent = 'Could not read this file. Try a PNG or JPEG.'
  }
}
