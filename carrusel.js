const carousel = document.querySelector('.specimen-carousel')
const track = carousel.querySelector('.specimen-track')
const slides = [...track.querySelectorAll('.specimen')]
const picker = carousel.querySelector('.specimen-picker')
const choices = [...picker.querySelectorAll('button')]
const controls = carousel.querySelector('.specimen-controls')
const status = carousel.querySelector('.specimen-status')
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
const canHover = matchMedia('(hover: hover) and (pointer: fine)')
const count = slides.length
const flowers = slides.map(slide => slide.querySelector('.specimen-art'))
const dialog = carousel.querySelector('.specimen-dialog')
const sheet = dialog.querySelector('.specimen-sheet-body')
const sheetImage = dialog.querySelector('.specimen-sheet-image')
const sheetTitle = dialog.querySelector('#ficha-floral-titulo')
const facts = [...carousel.querySelectorAll('.specimen-facts')]
const closeSheet = dialog.querySelector('.specimen-close')
let index = 0
let gesture = null
let suppressClick = false
let pendingDrag = 0
let dragFrame = 0

function wrap(value) {
  return ((value % count) + count) % count
}

function positionOf(number) {
  const half = count / 2
  return wrap(number + half) - half
}

function paint(drag = 0) {
  for (const [number, slide] of slides.entries()) {
    const slot = positionOf(number - index)
    const distance = slot - drag
    const depth = Math.abs(distance)
    slide.style.setProperty('--x', distance.toFixed(3))
    slide.style.setProperty('--depth', depth.toFixed(3))
    slide.style.setProperty('--opacity', Math.max(0, 1 - depth * .39).toFixed(3))
    slide.style.setProperty('--stack', String(12 - Math.round(depth * 3)))
    slide.toggleAttribute('data-distant', Math.abs(slot) > 2)
    slide.toggleAttribute('data-active', number === index)
  }
}

function select(number, announce = true) {
  const previous = index
  index = wrap(number)
  for (const [i, slide] of slides.entries()) {
    const before = positionOf(i - previous)
    const after = positionOf(i - index)
    slide.classList.toggle('no-slide', Math.abs(before - after) > count / 2)
    slide.setAttribute('aria-hidden', String(i !== index))
    flowers[i].tabIndex = i === index ? 0 : -1
    choices[i].setAttribute('aria-pressed', String(i === index))
  }
  paint()
  if (announce) {
    const separator = document.documentElement.lang === 'en' ? 'of' : 'de'
    status.textContent = `${choices[index].textContent}, ${index + 1} ${separator} ${count}`
  }
}

function moveBy(step) {
  select(index + step)
}

function resetTilt() {
  track.style.removeProperty('--tilt-x')
  track.style.removeProperty('--tilt-y')
}

function startDrag(event) {
  if (!event.isPrimary || event.button !== 0) return
  suppressClick = false
  gesture = { id: event.pointerId, startX: event.clientX, startY: event.clientY, dx: 0, horizontal: false }
}

function movePointer(event) {
  if (gesture?.id !== event.pointerId) {
    if (canHover.matches && !reduceMotion.matches) {
      const box = track.getBoundingClientRect()
      track.style.setProperty('--tilt-x', `${((event.clientY - box.top) / box.height - .5) * -7}deg`)
      track.style.setProperty('--tilt-y', `${((event.clientX - box.left) / box.width - .5) * 10}deg`)
    }
    return
  }

  const dx = event.clientX - gesture.startX
  const dy = event.clientY - gesture.startY
  if (!gesture.horizontal) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return
    if (Math.abs(dy) > Math.abs(dx)) {
      gesture = null
      return
    }
    gesture.horizontal = true
    track.setPointerCapture(event.pointerId)
    track.classList.add('is-dragging')
    resetTilt()
  }
  gesture.dx = dx
  if (reduceMotion.matches) return
  pendingDrag = Math.max(-1.12, Math.min(1.12, -dx / Math.min(track.clientWidth * .55, 280)))
  if (!dragFrame) {
    dragFrame = requestAnimationFrame(() => {
      dragFrame = 0
      paint(pendingDrag)
    })
  }
}

function endDrag(event) {
  if (gesture?.id !== event.pointerId) return
  const { horizontal, dx } = gesture
  gesture = null
  if (!horizontal) return
  suppressClick = true
  if (dragFrame) cancelAnimationFrame(dragFrame)
  dragFrame = 0
  track.classList.remove('is-dragging')
  if (event.type === 'pointerup' && Math.abs(dx) >= 35) moveBy(dx < 0 ? 1 : -1)
  else paint()
}

track.addEventListener('pointerdown', startDrag)
track.addEventListener('pointermove', movePointer)
track.addEventListener('pointerup', endDrag)
track.addEventListener('pointercancel', endDrag)
track.addEventListener('lostpointercapture', endDrag)
track.addEventListener('pointerleave', () => {
  if (gesture && !gesture.horizontal) gesture = null
  resetTilt()
})
function openSheet(number) {
  const image = flowers[number].querySelector('img')
  sheetTitle.textContent = choices[number].textContent
  sheetImage.src = image.getAttribute('src')
  sheetImage.alt = image.alt
  sheet.replaceChildren(facts[number].content.cloneNode(true))
  dialog.showModal()
}

for (const [number, flower] of flowers.entries()) {
  flower.addEventListener('click', (event) => {
    if (suppressClick && event.detail !== 0) return
    if (number !== index) select(number)
    openSheet(number)
  })
}
closeSheet.addEventListener('click', () => dialog.close())
dialog.addEventListener('pointerdown', (event) => {
  if (event.target !== dialog) return
  const box = dialog.getBoundingClientRect()
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) dialog.close()
})
dialog.addEventListener('close', () => flowers[index].focus({ preventScroll: true }))
controls.addEventListener('click', (event) => {
  const button = event.target.closest('[data-step]')
  if (button) moveBy(Number(button.dataset.step))
})
picker.addEventListener('click', (event) => {
  const button = event.target.closest('[data-specimen]')
  if (button) select(Number(button.dataset.specimen))
})
carousel.addEventListener('keydown', (event) => {
  if (dialog.open || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
  event.preventDefault()
  moveBy(event.key === 'ArrowRight' ? 1 : -1)
  if (picker.contains(event.target)) choices[index].focus()
  else if (track.contains(event.target)) flowers[index].focus({ preventScroll: true })
})

for (const flower of flowers) flower.disabled = false
select(0, false)
carousel.classList.add('is-ready')
picker.hidden = false
controls.hidden = false
