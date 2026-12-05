# 把主角（office_boy_anim.glb）的 Mixamo 骨架套到同事的靜態網格上：對齊尺寸 → 自動權重 → 匯出 glb
# blender -b --python rig.py -- <boy.glb> <in.glb> <out.glb>
import bpy, sys, mathutils
boy, src, out = sys.argv[sys.argv.index('--') + 1:]

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=boy)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in list(bpy.data.objects):
    if o.type == 'MESH':
        bpy.data.objects.remove(o, do_unlink=True)
# 骨架以外的空物件（glTF 匯入的根節點）留著當父層也沒關係；把骨架脫離父層、套用變換
bpy.ops.object.select_all(action='DESELECT')
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
for o in list(bpy.data.objects):
    if o.type == 'EMPTY':
        bpy.data.objects.remove(o, do_unlink=True)

bpy.ops.import_scene.gltf(filepath=src)
mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
bpy.ops.object.select_all(action='DESELECT')
mesh.select_set(True)
bpy.context.view_layer.objects.active = mesh
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.data.objects):
    if o.type == 'EMPTY':
        bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.remove_doubles(threshold=0.0005); bpy.ops.object.mode_set(mode='OBJECT')

# 網格的地標：總高、手臂最外側（T-pose）在哪個高度
vs = [mesh.matrix_world @ v.co for v in mesh.data.vertices]
H = max(v.z for v in vs) - min(v.z for v in vs)
z0 = min(v.z for v in vs)
tip = max(vs, key=lambda v: v.x)
# 手臂高度：最外側 10% 的頂點平均高度
far = [v for v in vs if v.x > tip.x * 0.9]
armZ = sum(v.z for v in far) / len(far)

def bone_w(name):
    return arm.matrix_world @ arm.data.bones['mixamorig:' + name].head_local
foot = bone_w('LeftFoot'); sh = bone_w('LeftArm'); hand = bone_w('LeftHand'); head = bone_w('Head')
footZ0 = min(bone_w('LeftToe_End').z, foot.z)
# 垂直：腳底 → 肩膀 對齊到 網格底 → 手臂高度
sz = (armZ - z0) / (sh.z - footZ0 + 0.02 * (sh.z - footZ0))
# 水平：手腕放在手臂末端往內 12%
sx = (tip.x * 0.86) / hand.x
print('H', H, 'armZ', armZ, 'tip', tip.x, 'sz', sz, 'sx', sx)
arm.scale = (arm.scale.x * sx, arm.scale.y * (sx + sz) / 2, arm.scale.z * sz)
bpy.context.view_layer.update()
# 腳底貼地
arm.location.z += z0 - (arm.matrix_world @ arm.data.bones['mixamorig:LeftToe_End'].head_local).z
arm.location.x += 0 - (arm.matrix_world @ arm.data.bones['mixamorig:Hips'].head_local).x
# 前後：Hips 放到網格中段
hipsW = arm.matrix_world @ arm.data.bones['mixamorig:Hips'].head_local
mid = [v for v in vs if abs(v.z - hipsW.z) < H * 0.05]
arm.location.y += sum(v.y for v in mid) / len(mid) - hipsW.y
bpy.context.view_layer.update()
# 骨架的縮放留在物件上（不套用），內建的 Idle / Run 關鍵格才會跟著一起縮

# 綁定：自動權重（失敗的頂點群組退回包絡）
bpy.ops.object.select_all(action='DESELECT')
mesh.select_set(True); arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
unweighted = sum(1 for v in mesh.data.vertices if not v.groups)
print('UNWEIGHTED', unweighted, '/', len(mesh.data.vertices))
# 沒拿到權重的頂點（自動權重偶爾漏掉的小碎塊）：抄最近一個有權重的頂點
from mathutils.kdtree import KDTree
md = mesh.data
good = [v for v in md.vertices if v.groups]
kd = KDTree(len(good))
for i, v in enumerate(good): kd.insert(v.co, i)
kd.balance()
for v in md.vertices:
    if v.groups: continue
    _, i, _ = kd.find(v.co)
    for g in good[i].groups:
        mesh.vertex_groups[g.group].add([v.index], g.weight, 'REPLACE')
print('UNWEIGHTED AFTER', sum(1 for v in md.vertices if not v.groups))

bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=True, export_skins=True, export_yup=True)
print('EXPORTED', out)
