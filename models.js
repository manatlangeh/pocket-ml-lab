function words(text) {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []
}

// Multinomial naive Bayes with uniform priors and add-one smoothing.
function classify(training, message) {
  const groups = Object.entries(training).map(([label, text]) => {
    const tokens = words(text)
    const counts = new Map()
    for (const word of tokens) counts.set(word, (counts.get(word) || 0) + 1)
    return {label, counts, size: tokens.length}
  })
  const vocab = new Set(groups.flatMap(g => [...g.counts.keys()]))
  const known = words(message).filter(w => vocab.has(w))
  if (!known.length) return []
  const results = groups.map(({label, counts, size}) => ({
    label, score: known.reduce((sum, w) =>
      sum + Math.log((1 + (counts.get(w) || 0)) / (size + vocab.size)), 0)
  })).sort((a,b) => b.score - a.score)
  const weights = results.map(r => Math.exp(r.score - results[0].score))
  const total = weights.reduce((a,b) => a+b)
  return results.map((r,i) => ({label:r.label, share:weights[i]/total}))
}

function distance(a,b) {
  return (a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2
}

function palette(points,k) {
  if (!points.length) return []
  const centers = [points[0]]
  // Seed each new center at the least represented color.
  while (centers.length < k) {
    let best = 0, candidate
    for (const p of points) {
      const d = Math.min(...centers.map(c => distance(p,c)))
      if (d > best) { best = d; candidate = p }
    }
    if (!candidate) break
    centers.push(candidate)
  }
  let bins
  for (let pass=0; pass<25; pass++) {
    bins = centers.map(() => ({sum:[0,0,0], count:0}))
    for (const p of points) {
      let nearest = 0
      for (let i=1; i<centers.length; i++)
        if (distance(p,centers[i]) < distance(p,centers[nearest])) nearest = i
      const bin = bins[nearest]
      bin.count++
      for (let j=0; j<3; j++) bin.sum[j] += p[j]
    }
    let shift = 0
    bins.forEach(({sum,count},i) => {
      if (!count) return
      const next = sum.map(v => v/count)
      shift += distance(next,centers[i])
      centers[i] = next
    })
    if (shift < 0.01) break
  }
  return bins.map(({count},i) => ({
    hex:'#'+centers[i].map(v => Math.round(v).toString(16).padStart(2,'0')).join(''),
    share:count/points.length
  })).filter(b => b.share).sort((a,b) => b.share-a.share)
}
if (typeof module !== 'undefined') module.exports = {classify,palette}
