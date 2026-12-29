import {
  AmbientLight,
  BackSide,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshPhongMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { centerAt, dimensions, rad, type Lens, type Hit } from './state'
import type { Prints } from './prints'

// Keep the diffraction bands tied to the viewing angle. The ring is actual
// geometry, so looking through the hub reveals the workbench on either side.
function foil(serial: CanvasTexture) {
  return new ShaderMaterial({
    uniforms: { etch: { value: serial } },
    vertexShader: `
    varying vec2 at;
    varying vec3 eye;
    varying vec3 normalEye;
    void main(){
      vec4 v = modelViewMatrix * vec4(position,1.);
      at=position.xy/59.5;
      normalEye=normalMatrix * normal;
      eye = -v.xyz;
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader: `
    uniform sampler2D etch;
    varying vec2 at;
    varying vec3 eye;
    varying vec3 normalEye;
    void main(){
     float r=length(at);
     vec3 n=normalize(normalEye);
     vec3 ray=reflect(-normalize(eye),n);
     float a=atan(at.y,at.x) + ray.x*1.2 + ray.y*.75;
     float flare=pow(abs(cos(a-.65)),13.)*.64+pow(abs(cos(a+1.28)),42.)*.54;
     vec3 rainbow=.5+.5*cos(13.*a+vec3(0.,2.09,4.19)+r*3.);
     vec3 col=vec3(.48,.52,.62)+.19*sin(a*3.)+.08*cos(a*8.);
     col+=flare*(vec3(.16,.18,.15)+rainbow*.78);
     col+=.09*cos(a*5.+r*1.8+vec3(0.,1.6,3.2));
     if(r<.38) col=mix(col,vec3(.24,.26,.34),.38);
     if(r<.315) col+=.19;
     if(r<.255) col=mix(col,vec3(.64,.65,.69),.58);
     if(r>.985||abs(r-.321)<.008||abs(r-.244)<.005) col*=.52;
     if(abs(r-.36)<.003||abs(r-.98)<.004) col+=.15;
     col -= .39*texture2D(etch,vec2(.5-at.x*.5,.5+at.y*.5)).a;
     gl_FragColor=vec4(col,1.);
    }`,
  })
}

export function createModel(
  canvas: HTMLCanvasElement,
  pages: Prints,
  context: WebGL2RenderingContext,
  onLoss: () => void
): Lens {
  const { platform } = pages
  const { w, h, card, mw, mh, shell } = dimensions(platform)
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new Scene()
  const camera = new PerspectiveCamera(31, 1, 5, 2000)
  const distance = 585
  camera.position.z = distance
  const dark = document.documentElement.dataset.light === 'off'
  const ray = new Raycaster()
  const bodies = new Set<BufferGeometry>(),
    paints = new Set<Material>(),
    maps = new Set<CanvasTexture>()
  const makeGroup = (node: Object3D, part?: Hit) => {
    const g = new Group()
    if (part) g.userData.hit = part
    node.add(g)
    return g
  }
  const view = makeGroup(scene)
  const shellGroup = makeGroup(view, 'shell')
  const chassis = makeGroup(shellGroup)
  const lid = makeGroup(chassis, 'lid')
  const tray = makeGroup(chassis)
  const piece = makeGroup(view, 'media')
  const plastic = (color: string, shine = 50, specular = 0x555566) =>
    new MeshPhongMaterial({ color, shininess: shine, specular })
  const print = (paper: HTMLCanvasElement) => {
    const map = new CanvasTexture(paper)
    maps.add(map)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = Math.min(6, renderer.capabilities.getMaxAnisotropy())
    const coated = paper !== pages.insert
    const material = new MeshPhongMaterial({ map, shininess: 48, specular: coated ? 0x17181a : 0x070608 })
    if (coated) {
      // Window and lamp reflected by the cellophane, softer than the rim.
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
         vec3 cell=reflect(-normalize(vViewPosition),normal);
         float band=cell.x*.79 + cell.y*.48;
         float shine=1.-smoothstep(.018,.18,abs(band-.12));
         float glint=1.-smoothstep(.003,.022,abs(band+.03));
         float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)), 2.3);
         outgoingLight+=vec3(.96,.88,.84)*(.049*shine+.019*glint)+vec3(.35,.4,.55)*rim;
         #include <opaque_fragment>
        `
        )
      }
    }
    return material
  }
  const resin = plastic(shell, 34, 0x45435b)
  const bright = plastic(new Color(shell).lerp(new Color('#f5ecff'), 0.23).getStyle(), 48, 0x575766)
  const deep = plastic(new Color(shell).multiplyScalar(0.43).getStyle(), 42, 0x33323f)
  const black = plastic('#20212b', 65)
  const metal = plastic('#e5e4ef', 90, 0xaaaaab)
  const add = (group: Group, geometry: BufferGeometry, mat: Material, x: number, y: number, z: number) => {
    const item = new Mesh(geometry, mat)
    bodies.add(geometry)
    paints.add(mat)
    item.position.set(x, y, z)
    group.add(item)
    return item
  }
  const shape = (
    parent: Group,
    mat: Material,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    r = 0.54
  ) => add(parent, new RoundedBoxGeometry(dx, dy, dz, r >= 0.77 ? 2 : 1, r), mat, x, y, z)
  const roll = (parent: Group, mat: Material, x: number, y: number, z: number, r: number, d: number) => {
    const tube = add(parent, new CylinderGeometry(r, r, d, 80), mat, x, y, z)
    tube.rotation.x = Math.PI / 2
    return tube
  }
  const hoop = (parent: Group, mat: Material, x: number, y: number, z: number, r: number, d: number) =>
    add(parent, new TorusGeometry(r, d, 8, 96), mat, x, y, z)
  const cover = (
    parent: Group,
    mat: Material,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    invert = false
  ) => {
    const patch = add(parent, new PlaneGeometry(dx, dy), mat, x, y, z)
    if (invert) patch.rotation.y = Math.PI
    return patch
  }

  // Both halves use the same hinge axis in millimetres, with free space between
  // their lips for the medium. Latches and the printed spine live on the tray.
  const cx = w / 2 + 1.65
  for (const [side, node] of [
    [1, lid],
    [-1, tray],
  ] as const) {
    shape(node, resin, cx, 0, side * 5.6, w, h, 2.8, 1.38)
    for (const s of [-1, 1]) {
      shape(node, resin, cx, s * (h / 2 - 1.55), side * 2.51, w - 1.4, 2.94, 4.93, 0.82)
      shape(node, bright, cx, s * (h / 2 - 1.55), side * 0.26, w - 5, 1.08, 0.38, 0.18)
      shape(node, deep, w + 0.1, s * (h * 0.272), side * 2.2, 3.1, h * 0.413, 4.2, 0.6)
      shape(node, resin, w + 0.51, s * (h * 0.28), side * 2.4, 2.38, h * 0.424, 4.48, 0.73)
      shape(node, resin, w - 2.16, s * h * 0.27, side * 2.18, 3.43, 11, 4.1, 0.7)
      shape(node, bright, w - 2.73, s * h * 0.27, side * 0.42, 2, 9, 0.69, 0.26)
    }
    shape(node, bright, 3.28, 0, side * 2.76, 2.34, h - 5, 3.35, 0.75)
    shape(node, bright, w + 0.48, 0, side * 3.55, 1.2, h * 0.129, 2.42, 0.38)
    for (let i = -3; i <= 3; i++) shape(node, resin, w + 0.85, i * 2, side * 3.06, 1.3, 0.64, 2, 0.24)
  }
  for (let i = -3; i <= 3; i++) {
    const barrel = add(
      chassis,
      new CylinderGeometry(2.67, 2.67, h / 7 - 1.08, 20),
      i % 2 ? deep : resin,
      0,
      (i * h) / 7,
      0
    )
    barrel.rotation.y = 0.1 * i
  }
  // The book strip swings with the centre of the hinge like a flexible sleeve.
  const hinge = makeGroup(chassis)
  shape(hinge, resin, -0.44, 0, 0, 2.9, h - 1, 13.6, 1.1)
  const spine = cover(hinge, print(pages.spine), -1.98, 0, 0, 11.53, h - 4)
  spine.rotation.y = -Math.PI / 2
  cover(tray, print(pages.lining), cx, 0, -4.12, w - 4.3, h - 5.8)
  cover(lid, print(pages.front), cx, 0, 7.04, w - 3.48, h - 5)
  cover(tray, print(pages.back), cx, 0, -7.04, w - 3.48, h - 5, true)
  const paper = makeGroup(lid, 'leaf')
  shape(paper, plastic('#e7be8c', 15), 0, 0, 0, w - 9.6, h - 11, 0.94, 0.37)
  cover(paper, print(pages.insert), 0, 0, 0.53, w - 10, h - 11.4)
  cover(paper, print(pages.letter), 0, 0, -0.53, w - 10, h - 11.4, true)
  for (const s of [-1, 1]) {
    shape(lid, resin, w - 6.5, s * h * 0.258, 2.58, 7, 13, 1.28, 0.62)
    shape(lid, bright, w - 9, s * h * 0.258, 1.93, 1.8, 11.25, 0.62, 0.3)
  }
  const tint = platform === 'switch2' ? plastic('#b91c2d') : black
  const py = card ? -h * 0.184 : 0
  const underside = card ? -1.7 : -0.88
  if (card) {
    shape(tray, deep, cx, py, -3.66, mw + 9, mh + 8, 1.29, 0.65)
    for (const s of [-1, 1]) {
      shape(tray, resin, cx + s * (mw / 2 + 2.28), py, -1.6, 3.36, mh + 7, 4.13, 1.05)
      for (const d of [-1, 1]) {
        shape(tray, bright, cx + s * (mw / 2 + 0.49), py + d * mh * 0.28, 0.45, 3.1, 8, 1.24, 0.58)
        shape(tray, resin, cx + s * mw * 0.34, py + d * (mh / 2 + 1.55), -2.12, 9, 2.88, 3.64, 0.79)
      }
      shape(tray, deep, cx + s * w * 0.386, 0, -3.74, 2, h * 0.734, 0.98, 0.45)
      shape(tray, bright, cx + s * w * 0.38, 0, -3, 1.36, h * 0.734, 0.72, 0.35)
    }
    shape(tray, deep, cx, h * 0.226, -3.9, w * 0.53, 1.15, 1, 0.45)
    shape(tray, bright, cx, h * 0.226 - 1.1, -3.81, w * 0.53, 1, 1.15, 0.46)
    // Key notch, printed face and a slotted rear connector.
    shape(piece, tint, 0, 0, 0, mw, mh, 2.53, 0.91)
    shape(piece, black, 0, 0.68, 1.27, mw - 1.86, mh - 4, 0.48, 0.21)
    cover(piece, print(pages.media), 0, 0.68, 1.533, mw - 2.46, mh - 4.6)
    shape(piece, tint, mw / 2 - 0.5, mh * 0.31, 0, 1.81, 3.8, 2.48, 0.35)
    for (let i = 0; i < 3; i++)
      shape(piece, deep, 0, -mh / 2 + 1.06 + i * 0.36, 1.27, 6.61 - i * 2, 0.32, 0.19, 0.07)
    shape(piece, tint, 0, mh * 0.258, -1.28, mw - 1, mh * 0.45, 0.61, 0.3)
    cover(piece, print(pages.reverse), 0, 0, -1.62, mw - 1.15, mh - 1.4, true)
    const gold = plastic('#eab550', 86, 0xcaa266)
    for (let i = 0; i < 12; i++) {
      const x = (i - 5.5) * 1.74
      shape(piece, gold, x, -7.75, -1.678, 1.32, 13.7, 0.16, 0.077)
      shape(piece, tint, x + 0.89, -7.86, -1.86, 0.38, 15.9, 0.75, 0.15)
    }
    for (const s of [-1, 1]) shape(piece, tint, 11.09 * s, -7.91, -1.8, 1.15, 16, 1, 0.24)
  } else {
    roll(tray, deep, cx, 0, -3.35, 61.75, 1.96)
    hoop(tray, bright, cx, 0, -2.12, 62.23, 0.76)
    hoop(tray, resin, cx, 0, -2.62, 64.7, 1.55)
    hoop(tray, bright, cx, 0, -2.28, 55.1, 0.66)
    for (const s of [-1, 1]) {
      roll(tray, deep, cx, s * 62, -3.34, 10.53, 1.77)
      roll(tray, resin, cx, s * 62, -2.64, 8.9, 1.77)
      for (const x of [-1, 1])
        shape(tray, resin, cx + x * w * 0.34, s * (h / 2 - 8), -2.8, 19, 3.32, 3.2, 1.24)
    }
    roll(tray, resin, cx, 0, -1.07, 7.29, 5.26)
    roll(tray, deep, cx, 0, 1.56, 5.76, 0.48)
    roll(tray, bright, cx, 0, 1.92, 4.4, 0.7)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      const tooth = shape(
        tray,
        resin,
        cx + Math.cos(a) * 6.79,
        Math.sin(a) * 6.79,
        1.31,
        2.36,
        2.18,
        2.21,
        0.7
      )
      tooth.rotation.z = a
    }
    const disc = add(piece, new RingGeometry(7.52, mw / 2, 160), print(pages.media), 0, 0, 0.7)
    disc.material.side = DoubleSide
    const etch = new CanvasTexture(pages.serial)
    maps.add(etch)
    const reverse = add(piece, new RingGeometry(7.52, mw / 2, 160), foil(etch), 0, 0, -0.7)
    reverse.material.side = BackSide
    for (const r of [7.53, mw / 2]) {
      const wall = add(piece, new CylinderGeometry(r, r, 1.4, 160, 1, true), metal, 0, 0, 0)
      wall.material.side = DoubleSide
      wall.rotation.x = Math.PI / 2
      hoop(piece, metal, 0, 0, 0.65, r, 0.19)
    }
  }

  // Merge the repeated mouldings of each rigid part, keeping the actual
  // movable groups and their picking surfaces separate.
  for (const group of [chassis, lid, tray, piece]) {
    const byPaint = new Map<Material, Mesh[]>()
    for (const m of group.children) {
      if (!(m instanceof Mesh) || m.material.map || m.material.isShaderMaterial) continue
      if (!byPaint.has(m.material)) byPaint.set(m.material, [])
      byPaint.get(m.material)!.push(m)
    }
    for (const [paint, meshes] of byPaint) {
      if (meshes.length < 2) continue
      const batch = meshes.map((m) => {
        m.updateMatrix()
        const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry
        return geo.applyMatrix4(m.matrix)
      })
      const merged = mergeGeometries(batch)
      add(group, merged, paint, 0, 0, 0)
      for (const m of meshes) {
        group.remove(m)
        bodies.delete(m.geometry)
        m.geometry.dispose()
      }
      for (const geo of batch) geo.dispose()
    }
  }
  scene.add(new AmbientLight(0xffffff, 0.54), new HemisphereLight(0xe6eeff, 0xffddc7, 1.04))
  const key = new DirectionalLight(dark ? 0xf1f3ff : 0xffefe2, 1.93)
  key.position.set(-260, 320, 470)
  scene.add(key)
  const fill = new DirectionalLight(dark ? 0xaebafa : 0xbdd6ff, 1)
  fill.position.set(440, -85, 260)
  scene.add(fill)
  const rim = new DirectionalLight(dark ? 0x8895ff : 0xffb077, 2.95)
  rim.position.set(100, 290, -150)
  scene.add(rim)
  let width = 0,
    height = 0,
    ratio = 0
  const probe = new Vector3()
  let destroyed = false
  canvas.addEventListener('webglcontextlost', onLoss)
  return {
    pages,
    paint(state) {
      if (destroyed) return
      const { angle, yaw, pitch, roll: twist, zoom, spin } = state
      const slip = state.lift < 0
      const lift = Math.abs(state.lift)
      const widthNow = canvas.clientWidth,
        heightNow = canvas.clientHeight
      if (!widthNow || !heightNow) return
      const scale = Math.min(
        Math.max(window.devicePixelRatio || 1, 1.42),
        2,
        Math.sqrt(2180000 / (widthNow * heightNow))
      )
      if (width !== widthNow || height !== heightNow || scale !== ratio) {
        width = widthNow
        height = heightNow
        ratio = scale
        renderer.setPixelRatio(ratio)
        renderer.setSize(width, height, false)
        camera.aspect = width / height
      }
      if (camera.zoom !== zoom) camera.zoom = zoom
      camera.updateProjectionMatrix()
      lid.rotation.y = -angle * rad
      hinge.rotation.y = lid.rotation.y * 0.5
      const grip = centerAt(angle, w)
      chassis.position.x = -grip
      chassis.position.z = (1 - angle / 180) * -2.4
      shellGroup.visible = lift < 0.99
      shellGroup.position.y = -lift * lift * (h * 1.85)
      shellGroup.position.z = -lift * 156
      shellGroup.rotation.x = lift * -0.54
      const drawBack = lift * lift * (3 - 2 * lift)
      const enlarge = slip ? 1 : card ? 4.45 : 1.21
      if (slip) {
        if (paper.parent !== view) view.add(paper)
        if (piece.parent !== chassis) chassis.add(piece)
        piece.position.set(cx, py, underside)
        piece.scale.setScalar(1)
        piece.rotation.z = 0
        const a = angle * rad,
          z = 3.77
        paper.position.set(
          (cx * Math.cos(a) - z * Math.sin(a) - grip) * (1 - drawBack),
          Math.sin(lift * Math.PI) * 15,
          (cx * Math.sin(a) + z * Math.cos(a) + chassis.position.z) * (1 - drawBack) +
            Math.sin(lift * Math.PI) * 23
        )
        paper.rotation.y = (Math.PI - a) * (1 - drawBack)
      } else {
        if (piece.parent !== view) view.add(piece)
        if (paper.parent !== lid) lid.add(paper)
        paper.position.set(cx, 0, 3.77)
        paper.rotation.y = Math.PI
        piece.position.set(
          (cx - grip) * (1 - drawBack),
          py * (1 - drawBack),
          (underside + chassis.position.z) * (1 - lift) + Math.sin(lift * Math.PI) * 19
        )

        piece.scale.setScalar(1 + (enlarge - 1) * drawBack)
        piece.rotation.z = rad * spin
      }
      view.rotation.set(pitch * rad, yaw * rad, twist * rad, 'YXZ')
      const halfWidth = w + 3 - grip
      const t = Math.tan((camera.fov * rad) / 2)
      const a = camera.aspect
      let reach = (h * 0.57) / t
      // Fit the changing silhouette, even at the instant a lid points toward the camera.
      // Never auto-grow when it turns edge-on.
      for (const x of [0, w + 3])
        for (const y of [-h / 2, h / 2])
          for (const side of [0, 1]) {
            const theta = side ? angle * rad : 0
            probe.set(x * Math.cos(theta) - grip, y, x * Math.sin(theta))
            probe.applyQuaternion(view.quaternion)
            reach = Math.max(
              reach,
              probe.z + (Math.max(Math.abs(probe.x) / a, Math.abs(probe.y)) * 1.105) / t
            )
          }
      reach = Math.max(reach, (halfWidth * 1.085) / t / a)
      const looseFit = (Math.max(slip ? h - 11 : mh, (slip ? w - 10 : mw) / a) * enlarge * 0.595) / t
      view.scale.setScalar(distance / (reach + (looseFit - reach) * drawBack))
      renderer.render(scene, camera)
    },
    hit(x, y) {
      ray.setFromCamera(new Vector2(x * 2 - 1, 1 - y * 2), camera)
      const held = piece.parent === view ? piece : paper
      const targets = shellGroup.visible ? [held, shellGroup] : [held]
      const direct = ray.intersectObjects(targets, true)[0]
      if (!direct && !card && held === piece && !shellGroup.visible) {
        // The hub is an actual hole. A finger pressing its centre should
        // still be able to pick up the disc, including from the silver side.
        const center = piece.getWorldPosition(probe)
        if (ray.ray.distanceToPoint(center) < piece.getWorldScale(new Vector3()).x * 7.6) return 'media'
      }
      let which: Object3D | undefined = direct?.object
      while (which && !which.userData.hit) which = which.parent ?? undefined
      if (which === tray || which === shellGroup) {
        // Pressing the centre hub should release the medium too.
        const at = piece.worldToLocal(direct.point.clone())
        if (Math.hypot(at.x, at.y) < 8.5 && Math.abs(at.z) < 4.5 && direct.face?.normal) return 'media'
      }
      return which?.userData.hit || 'air'
    },
    dispose() {
      if (destroyed) return
      destroyed = true
      canvas.removeEventListener('webglcontextlost', onLoss)
      for (const tex of maps) tex.dispose()
      for (const mat of paints) mat.dispose()
      for (const geo of bodies) geo.dispose()
      renderer.dispose()
      if (!context.isContextLost()) renderer.forceContextLoss()
    },
  }
}
