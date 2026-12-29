import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

interface StatueSceneProps {
  beatRef: React.MutableRefObject<number>
  pointerRef: React.MutableRefObject<{ x: number; y: number }>
  onReady?: () => void
  onInteract?: () => void
}

function createEmberTexture(): THREE.CanvasTexture {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const half = size / 2
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half)
  grad.addColorStop(0, 'rgba(255, 235, 230, 1)')
  grad.addColorStop(0.18, 'rgba(255, 110, 95, 0.95)')
  grad.addColorStop(0.45, 'rgba(232, 20, 31, 0.45)')
  grad.addColorStop(0.75, 'rgba(140, 8, 16, 0.12)')
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function createFloorGlowTexture(): THREE.CanvasTexture {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const half = size / 2
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half)
  grad.addColorStop(0, 'rgba(255, 185, 185, 0.95)')
  grad.addColorStop(0.28, 'rgba(210, 35, 42, 0.72)')
  grad.addColorStop(0.58, 'rgba(95, 10, 14, 0.35)')
  grad.addColorStop(0.84, 'rgba(24, 3, 4, 0.08)')
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.needsUpdate = true
  return tex
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function StatueScene({ beatRef, pointerRef, onReady, onInteract }: StatueSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const onInteractRef = useRef(onInteract)
  onInteractRef.current = onInteract
  const [readyState, setReadyState] = useState<'loading' | 'intro' | 'plain'>('loading')

  useEffect(() => {
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    let disposed = false
    let rafId = 0

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap

    const scene = new THREE.Scene()
    scene.fog = new THREE.FogExp2(0x140203, 0.145)

    const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 40)

    const resize = () => {
      const width = container.clientWidth || window.innerWidth
      const height = container.clientHeight || window.innerHeight
      camera.aspect = width / Math.max(height, 1)
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    }
    resize()

    // Soft atmospheric backdrop dome behind the statue
    const backdropCanvas = document.createElement('canvas')
    backdropCanvas.width = 512
    backdropCanvas.height = 512
    const bctx = backdropCanvas.getContext('2d')!
    const bgGrad = bctx.createLinearGradient(0, 0, 0, 512)
    bgGrad.addColorStop(0, '#180103')
    bgGrad.addColorStop(0.45, '#3b0509')
    bgGrad.addColorStop(0.82, '#1d0204')
    bgGrad.addColorStop(1, '#060101')
    bctx.fillStyle = bgGrad
    bctx.fillRect(0, 0, 512, 512)
    const radial = bctx.createRadialGradient(256, 230, 10, 256, 230, 240)
    radial.addColorStop(0, 'rgba(130, 12, 20, 0.55)')
    radial.addColorStop(0.55, 'rgba(65, 5, 10, 0.25)')
    radial.addColorStop(1, 'rgba(0, 0, 0, 0)')
    bctx.fillStyle = radial
    bctx.fillRect(0, 0, 512, 512)
    const bgTex = new THREE.CanvasTexture(backdropCanvas)
    bgTex.colorSpace = THREE.SRGBColorSpace
    scene.background = bgTex

    // Sculptural crimson lighting rig matching the moody studio render
    const hemiLight = new THREE.HemisphereLight(0xffb5b8, 0x260204, 0.55)
    scene.add(hemiLight)

    // Strong front-left key spotlight casting soft floor shadow to the back-right
    const keyLight = new THREE.SpotLight(0xffd6d2, 24, 18, Math.PI / 4.2, 0.72, 1.35)
    keyLight.position.set(-2.1, 4.1, 3.2)
    keyLight.target.position.set(0, 0.9, 0)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.bias = -0.0006
    keyLight.shadow.radius = 4
    keyLight.shadow.camera.near = 1
    keyLight.shadow.camera.far = 12
    scene.add(keyLight)
    scene.add(keyLight.target)

    // Saturated crimson side fill
    const crimsonFill = new THREE.DirectionalLight(0xe8141f, 2.2)
    crimsonFill.position.set(2.8, 1.8, 1.4)
    scene.add(crimsonFill)

    // Crisp rim light outlining crown, veil, shoulders, book, and chains
    const rimLightLeft = new THREE.SpotLight(0xff4a54, 18, 14, Math.PI / 3.5, 0.85, 1.2)
    rimLightLeft.position.set(-2.4, 2.6, -2.5)
    rimLightLeft.target.position.set(0, 1.1, 0)
    scene.add(rimLightLeft)
    scene.add(rimLightLeft.target)

    const rimLightRight = new THREE.PointLight(0xff7870, 12, 12, 1.4)
    rimLightRight.position.set(2.0, 2.2, -2.2)
    scene.add(rimLightRight)

    // Back sculptural fill so 360° rear view looks just as dramatic as the front
    const backFill = new THREE.DirectionalLight(0xff3844, 2.1)
    backFill.position.set(0.2, 2.3, -3.6)
    scene.add(backFill)

    // Subtle soft side bounce for smooth transitions across 360° spin
    const sideBounce = new THREE.PointLight(0xffb0a8, 4.5, 9, 1.5)
    sideBounce.position.set(-2.5, 1.4, 0.2)
    scene.add(sideBounce)

    // Warm subtle under-glow near center torso / book
    const coreGlow = new THREE.PointLight(0xff1e2a, 5.5, 6.5, 1.7)
    coreGlow.position.set(0.15, 1.25, 1.35)
    scene.add(coreGlow)

    // Floor catching soft spotlight pool and statue shadow
    const floorTex = createFloorGlowTexture()
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x3b070b,
      roughness: 0.92,
      metalness: 0.04,
      map: floorTex,
      transparent: true,
      opacity: 0.95,
    })
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), floorMat)
    floor.rotation.x = -Math.PI / 2
    floor.position.y = 0
    floor.receiveShadow = true
    scene.add(floor)

    // Floating crimson ember bokeh particles
    const emberCount = 210
    const emberPositions = new Float32Array(emberCount * 3)
    const emberSpeeds = new Float32Array(emberCount)
    const emberPhases = new Float32Array(emberCount)
    const emberDrifts = new Float32Array(emberCount)
    const emberSpreadX = 6.2
    const emberSpreadZ = 4.6
    const emberMaxY = 3.9

    for (let i = 0; i < emberCount; i++) {
      emberPositions[i * 3] = (Math.random() - 0.5) * emberSpreadX
      emberPositions[i * 3 + 1] = Math.random() * emberMaxY
      emberPositions[i * 3 + 2] = (Math.random() - 0.5) * emberSpreadZ - 0.35
      emberSpeeds[i] = 0.035 + Math.random() * 0.085
      emberPhases[i] = Math.random() * Math.PI * 2
      emberDrifts[i] = (Math.random() - 0.5) * 0.12
    }

    const emberGeo = new THREE.BufferGeometry()
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3))
    const emberTex = createEmberTexture()
    const emberMat = new THREE.PointsMaterial({
      map: emberTex,
      color: 0xff5a52,
      size: 0.095,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    })
    const embers = new THREE.Points(emberGeo, emberMat)
    scene.add(embers)

    // Secondary larger soft background embers for depth
    const bgEmberCount = 65
    const bgEmberPositions = new Float32Array(bgEmberCount * 3)
    const bgEmberSpeeds = new Float32Array(bgEmberCount)
    for (let i = 0; i < bgEmberCount; i++) {
      bgEmberPositions[i * 3] = (Math.random() - 0.5) * 7.5
      bgEmberPositions[i * 3 + 1] = Math.random() * 4.2
      bgEmberPositions[i * 3 + 2] = -0.8 - Math.random() * 2.8
      bgEmberSpeeds[i] = 0.018 + Math.random() * 0.04
    }
    const bgEmberGeo = new THREE.BufferGeometry()
    bgEmberGeo.setAttribute('position', new THREE.BufferAttribute(bgEmberPositions, 3))
    const bgEmberMat = new THREE.PointsMaterial({
      map: emberTex,
      color: 0xff2b33,
      size: 0.18,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    })
    const bgEmbers = new THREE.Points(bgEmberGeo, bgEmberMat)
    scene.add(bgEmbers)

    let statueHeight = 2.0
    const statueGroup = new THREE.Group()
    scene.add(statueGroup)

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy()
    const loader = new GLTFLoader()
    let introStartTime = 0
    let smoothScroll = 0
    let scrollVelocity = 0
    let smoothPx = 0
    let smoothPy = 0

    // Interactive 360° rotation + inertia + pinch zoom state
    let targetYaw = 0
    let currentYaw = 0
    let yawVelocity = 0
    let targetPitch = 0
    let currentPitch = 0
    let targetZoom = 1
    let currentZoom = 1

    const isInteractiveTarget = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false
      return Boolean(
        target.closest('a, button, input, textarea, select, label, .s-player, .c-discord, .c-buttons')
      )
    }

    let isDraggingMouse = false
    let activePointerId: number | null = null
    let lastClientX = 0
    let lastClientY = 0
    let lastMoveTime = 0
    let interacted = false

    const markInteracted = () => {
      if (!interacted) {
        interacted = true
        onInteractRef.current?.()
      }
    }

    // Mouse / stylus drag handlers
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return // handled by dedicated touch listeners for smart scroll lock
      if (e.button !== 0 || isInteractiveTarget(e.target)) return
      isDraggingMouse = true
      activePointerId = e.pointerId
      lastClientX = e.clientX
      lastClientY = e.clientY
      lastMoveTime = performance.now()
      yawVelocity = 0
      document.body.classList.add('is-rotating-statue')
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingMouse || e.pointerId !== activePointerId) return
      const now = performance.now()
      const dtMs = Math.max(8, now - lastMoveTime)
      const dx = e.clientX - lastClientX
      const dy = e.clientY - lastClientY
      lastClientX = e.clientX
      lastClientY = e.clientY
      lastMoveTime = now

      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) markInteracted()

      const sensitivity = 0.0085
      targetYaw += dx * sensitivity
      targetPitch = Math.max(-0.24, Math.min(0.62, targetPitch + dy * 0.0042))
      // Track angular velocity for silky inertia coast on release
      yawVelocity = (dx * sensitivity) / (dtMs / 16.67)
    }

    const endMouseDrag = () => {
      if (!isDraggingMouse) return
      isDraggingMouse = false
      activePointerId = null
      document.body.classList.remove('is-rotating-statue')
    }

    // Double click anywhere on background resets statue smoothly to front hero pose
    const onDoubleClick = (e: MouseEvent) => {
      if (isInteractiveTarget(e.target)) return
      targetYaw = 0
      targetPitch = 0
      targetZoom = 1
      yawVelocity = 0
    }

    // Dedicated touch handlers: horizontal swipe spins statue 360°, vertical swipe scrolls page, pinch zooms
    let touchMode: 'none' | 'pending' | 'rotate' | 'scroll' | 'pinch' = 'none'
    let touchStartX = 0
    let touchStartY = 0
    let lastTouchX = 0
    let lastTouchY = 0
    let lastTouchTime = 0
    let pinchStartDist = 0
    let pinchStartZoom = 1

    const getTouchDist = (t1: Touch, t2: Touch) =>
      Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        touchMode = 'pinch'
        pinchStartDist = getTouchDist(e.touches[0], e.touches[1])
        pinchStartZoom = targetZoom
        yawVelocity = 0
        markInteracted()
        return
      }
      if (e.touches.length !== 1 || isInteractiveTarget(e.target)) {
        touchMode = 'none'
        return
      }
      touchMode = 'pending'
      touchStartX = lastTouchX = e.touches[0].clientX
      touchStartY = lastTouchY = e.touches[0].clientY
      lastTouchTime = performance.now()
      yawVelocity = 0
    }

    const onTouchMove = (e: TouchEvent) => {
      if (touchMode === 'pinch' && e.touches.length === 2) {
        e.preventDefault()
        const dist = getTouchDist(e.touches[0], e.touches[1])
        if (pinchStartDist > 0) {
          targetZoom = Math.max(0.62, Math.min(1.45, pinchStartZoom * (pinchStartDist / dist)))
        }
        return
      }

      if (e.touches.length !== 1 || touchMode === 'none' || touchMode === 'scroll') return

      const tx = e.touches[0].clientX
      const ty = e.touches[0].clientY

      if (touchMode === 'pending') {
        const totalDx = Math.abs(tx - touchStartX)
        const totalDy = Math.abs(ty - touchStartY)
        if (totalDx < 6 && totalDy < 6) return
        if (totalDx > totalDy * 0.85) {
          touchMode = 'rotate'
          markInteracted()
        } else {
          touchMode = 'scroll'
          return
        }
      }

      if (touchMode === 'rotate') {
        e.preventDefault()
        const now = performance.now()
        const dtMs = Math.max(8, now - lastTouchTime)
        const dx = tx - lastTouchX
        const dy = ty - lastTouchY
        lastTouchX = tx
        lastTouchY = ty
        lastTouchTime = now

        const sensitivity = 0.0115
        targetYaw += dx * sensitivity
        targetPitch = Math.max(-0.22, Math.min(0.58, targetPitch + dy * 0.0038))
        yawVelocity = (dx * sensitivity) / (dtMs / 16.67)
      }
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        touchMode = 'none'
      } else if (e.touches.length === 1 && touchMode === 'pinch') {
        touchMode = 'none'
      }
    }

    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', endMouseDrag)
    window.addEventListener('pointercancel', endMouseDrag)
    window.addEventListener('blur', endMouseDrag)
    window.addEventListener('dblclick', onDoubleClick)
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchEnd, { passive: true })

    const clock = new THREE.Clock()

    // Initialize scroll progress immediately
    const getScrollProgress = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const posterRange = Math.max(1, Math.min(maxScroll, window.innerHeight * 2))
      return Math.max(0, Math.min(1, window.scrollY / posterRange))
    }
    smoothScroll = getScrollProgress()

    const currentCamPos = new THREE.Vector3(0, 1.05, 3.6)
    const currentLookAt = new THREE.Vector3(0, 1.0, 0)
    const desiredCamPos = new THREE.Vector3()
    const desiredLookAt = new THREE.Vector3()

    const animate = () => {
      if (disposed) return
      rafId = requestAnimationFrame(animate)

      const dt = Math.min(clock.getDelta(), 0.05)
      const elapsed = clock.elapsedTime

      // Critically-damped spring interpolation for cinema-smooth camera scroll
      const targetScroll = getScrollProgress()
      const omega = 6.2
      const f = 1 + 2 * dt * omega
      const oo = omega * omega
      const hoo = dt * oo
      const hhoo = dt * hoo
      const detInv = 1 / (f + hhoo)
      const detX = f * smoothScroll + dt * scrollVelocity + hhoo * targetScroll
      const detV = scrollVelocity + hoo * (targetScroll - smoothScroll)
      smoothScroll = detX * detInv
      scrollVelocity = detV * detInv

      // Silky exponential pointer damping
      const pAlpha = 1 - Math.exp(-dt * 4.2)
      smoothPx = lerp(smoothPx, pointerRef.current.x, pAlpha)
      smoothPy = lerp(smoothPy, pointerRef.current.y, pAlpha)

      // Apply inertia coast when not actively dragging
      if (!isDraggingMouse && touchMode !== 'rotate') {
        if (Math.abs(yawVelocity) > 0.0001) {
          targetYaw += yawVelocity * (dt * 60)
          yawVelocity *= Math.pow(0.92, dt * 60)
        } else {
          yawVelocity = 0
        }
      }

      // Smoothly damp 360° yaw, pitch, and pinch zoom
      const rotAlpha = 1 - Math.exp(-dt * 9.5)
      currentYaw = lerp(currentYaw, targetYaw, rotAlpha)
      currentPitch = lerp(currentPitch, targetPitch, rotAlpha)
      currentZoom = lerp(currentZoom, targetZoom, rotAlpha)

      const beat = beatRef.current
      const width = container.clientWidth || window.innerWidth
      const isMobile = width <= 720

      // Intro dolly sweep (easeOutQuint over ~2.3s)
      let introT = 1
      if (!prefersReducedMotion && introStartTime > 0) {
        introT = Math.min(1, (performance.now() - introStartTime) / 2300)
      }
      const introEase = 1 - Math.pow(1 - introT, 5)

      // Scroll stage transitions
      const s1 = smoothstep(0.0, 0.5, smoothScroll) // Hero -> About me
      const s2 = smoothstep(0.5, 1.0, smoothScroll) // About me -> What I do

      if (isMobile) {
        const heroZ = statueHeight * 2.25
        const midZ = statueHeight * 1.65
        const lowZ = statueHeight * 1.32

        const z = lerp(lerp(heroZ, midZ, s1), lowZ, s2) * currentZoom
        const targetY = lerp(
          lerp(statueHeight * 0.45, statueHeight * 0.56, s1),
          statueHeight * 0.48,
          s2
        )
        const camY = lerp(
          lerp(statueHeight * 0.47, statueHeight * 0.57, s1),
          statueHeight * 0.51,
          s2
        )

        desiredCamPos.set(
          smoothPx * 0.14,
          camY + (1 - introEase) * 0.35 - smoothPy * 0.08 + currentPitch * 1.35,
          z + (1 - introEase) * 1.15
        )
        desiredLookAt.set(0, targetY, 0)
      } else {
        const heroZ = statueHeight * 1.82
        const projZ = statueHeight * 1.24
        const listZ = statueHeight * 0.88

        const targetX = lerp(
          lerp(0, -statueHeight * 0.21, s1),
          -statueHeight * 0.19,
          s2
        )
        const targetY = lerp(
          lerp(statueHeight * 0.49, statueHeight * 0.62, s1),
          statueHeight * 0.44,
          s2
        )
        const camX = lerp(
          lerp(0, -statueHeight * 0.25, s1),
          -statueHeight * 0.21,
          s2
        )
        const camY = lerp(
          lerp(statueHeight * 0.51, statueHeight * 0.63, s1),
          statueHeight * 0.46,
          s2
        )
        const camZ = lerp(lerp(heroZ, projZ, s1), listZ, s2) * currentZoom

        desiredCamPos.set(
          camX + smoothPx * 0.22 + (1 - introEase) * 0.12,
          camY - smoothPy * 0.11 + (1 - introEase) * 0.42 + currentPitch * 1.35,
          camZ + (1 - introEase) * 1.35
        )
        desiredLookAt.set(
          targetX + smoothPx * 0.04,
          targetY - smoothPy * 0.02,
          0
        )
      }

      // Subtle living camera breath
      const breath = Math.sin(elapsed * 0.55) * 0.014
      desiredCamPos.y += breath

      const camAlpha = 1 - Math.exp(-dt * 6.5)
      currentCamPos.lerp(desiredCamPos, camAlpha)
      currentLookAt.lerp(desiredLookAt, camAlpha)
      camera.position.copy(currentCamPos)
      camera.lookAt(currentLookAt)

      // Full 360° interactive rotation + subtle cursor tracking
      statueGroup.rotation.y = currentYaw + smoothPx * 0.06

      // Pulse crimson lights softly with beat
      coreGlow.intensity = 5.0 + beat * 2.2 + Math.sin(elapsed * 1.1) * 0.35
      crimsonFill.intensity = 2.0 + beat * 0.45
      keyLight.intensity = 22.5 + beat * 3.5

      // Drift ember particles upward
      if (!prefersReducedMotion) {
        const posAttr = emberGeo.getAttribute('position') as THREE.BufferAttribute
        const arr = posAttr.array as Float32Array
        for (let i = 0; i < emberCount; i++) {
          let y = arr[i * 3 + 1] + emberSpeeds[i] * dt * (1 + beat * 0.35)
          let x = arr[i * 3] + Math.sin(elapsed * 0.45 + emberPhases[i]) * emberDrifts[i] * dt
          if (y > emberMaxY) {
            y = 0.05
            x = (Math.random() - 0.5) * emberSpreadX
          }
          arr[i * 3] = x
          arr[i * 3 + 1] = y
        }
        posAttr.needsUpdate = true

        const bgAttr = bgEmberGeo.getAttribute('position') as THREE.BufferAttribute
        const bgArr = bgAttr.array as Float32Array
        for (let i = 0; i < bgEmberCount; i++) {
          let y = bgArr[i * 3 + 1] + bgEmberSpeeds[i] * dt
          if (y > 4.2) {
            y = 0.0
            bgArr[i * 3] = (Math.random() - 0.5) * 7.5
          }
          bgArr[i * 3 + 1] = y
        }
        bgAttr.needsUpdate = true
      }

      emberMat.opacity = 0.8 + beat * 0.2
      emberMat.size = 0.092 + beat * 0.018

      renderer.render(scene, camera)
    }

    loader.load(
      '/samples/statue/statue.gltf',
      (gltf) => {
        if (disposed) return

        const model = gltf.scene
        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh
            mesh.castShadow = true
            mesh.receiveShadow = true
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
            mats.forEach((mat) => {
              if (mat instanceof THREE.MeshStandardMaterial) {
                if (mat.map) {
                  mat.map.anisotropy = maxAnisotropy
                  mat.map.colorSpace = THREE.SRGBColorSpace
                }
                if (mat.normalMap) mat.normalMap.anisotropy = maxAnisotropy
                if (mat.roughnessMap) mat.roughnessMap.anisotropy = maxAnisotropy
                mat.color.setHex(0xeadede)
                mat.roughness = 0.72
                mat.metalness = 0.08
                mat.normalScale.set(1.15, 1.15)
                mat.envMapIntensity = 0.8
              }
            })
          }
        })

        // Normalize statue so its feet sit cleanly on y = 0 and height is ~2.05 units
        const rawBox = new THREE.Box3().setFromObject(model)
        const rawSize = new THREE.Vector3()
        const rawCenter = new THREE.Vector3()
        rawBox.getSize(rawSize)
        rawBox.getCenter(rawCenter)

        const targetHeight = 2.05
        const scale = targetHeight / Math.max(rawSize.y, 0.001)
        model.scale.setScalar(scale)
        model.position.set(
          -rawCenter.x * scale,
          -rawBox.min.y * scale,
          -rawCenter.z * scale
        )

        statueGroup.add(model)
        statueHeight = targetHeight

        // Update light targets to center on normalized statue
        keyLight.target.position.set(0, statueHeight * 0.45, 0)
        rimLightLeft.target.position.set(0, statueHeight * 0.52, 0)

        // Pre-compile shaders before fade-in so the first frame has zero stutter
        renderer.compile(scene, camera)

        // Snap starting camera position for intro
        introStartTime = performance.now()
        currentCamPos.set(0, statueHeight * 0.56, statueHeight * (prefersReducedMotion ? 1.82 : 2.35))
        currentLookAt.set(0, statueHeight * 0.49, 0)

        setReadyState(prefersReducedMotion ? 'plain' : 'intro')
        onReady?.()
        animate()
      },
      undefined,
      (err) => {
        console.error('Failed to load statue.gltf:', err)
      }
    )

    const onResize = () => resize()
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', endMouseDrag)
      window.removeEventListener('pointercancel', endMouseDrag)
      window.removeEventListener('blur', endMouseDrag)
      window.removeEventListener('dblclick', onDoubleClick)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      document.body.classList.remove('is-rotating-statue')
      emberGeo.dispose()
      emberMat.dispose()
      bgEmberGeo.dispose()
      bgEmberMat.dispose()
      emberTex.dispose()
      floorTex.dispose()
      floorMat.dispose()
      bgTex.dispose()
      floor.geometry.dispose()
      renderer.dispose()
    }
  }, [beatRef, pointerRef, onReady])

  return (
    <div
      ref={containerRef}
      className="s-statue"
      data-world="statue"
      data-ready={readyState === 'loading' ? undefined : readyState}
    >
      <img src="/samples/statue/still.webp" alt="" />
      <canvas ref={canvasRef} />
    </div>
  )
}
