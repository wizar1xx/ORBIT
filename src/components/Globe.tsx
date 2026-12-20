import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Stars, useTexture } from "@react-three/drei";
import * as THREE from "three";
import type { SpaceObject } from "../data/satellites";

const EARTH_TEXTURE = "https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg";

function Earth() {
  const texture = useTexture(EARTH_TEXTURE);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  return (
    <group>
      <mesh>
        <sphereGeometry args={[1.25,96,96]}/>
        <meshStandardMaterial map={texture} roughness={0.92}/>
      </mesh>
      <mesh scale={1.035}>
        <sphereGeometry args={[1.25,64,64]}/>
        <meshBasicMaterial color="#218dff" transparent opacity={0.13} side={THREE.BackSide} blending={THREE.AdditiveBlending} depthWrite={false}/>
      </mesh>
      <mesh scale={1.09}>
        <sphereGeometry args={[1.25,64,64]}/>
        <meshBasicMaterial color="#168bff" transparent opacity={0.05} side={THREE.BackSide} blending={THREE.AdditiveBlending} depthWrite={false}/>
      </mesh>
    </group>
  );
}

function OrbitPath({object,selected}:{object:SpaceObject;selected:boolean}) {
  const geometry = useMemo(() => {
    const points:THREE.Vector3[] = [];
    const radius = 1.25 * (1 + object.altitude / 6378.137);
    const tilt = object.inclination * Math.PI / 180;
    for(let i=0;i<=180;i++){
      const a=i/180*Math.PI*2;
      const x=radius*Math.cos(a);
      const y=radius*Math.sin(a)*Math.sin(tilt);
      const z=radius*Math.sin(a)*Math.cos(tilt);
      points.push(new THREE.Vector3(x,y,z));
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  },[object.altitude,object.inclination]);

  return (
    <primitive object={new THREE.Line(geometry, new THREE.LineBasicMaterial({color:selected?"#a98aff":"#299bdf", transparent:true, opacity:selected?0.72:0.16}))} />
  );
}

function SatelliteMarker({object,selected,onSelect}:{object:SpaceObject;selected:boolean;onSelect:(id:string)=>void}) {
  const position:[number,number,number]=[object.x,object.y,object.z];
  return (
    <group position={position} onClick={(e)=>{e.stopPropagation();onSelect(object.id);}}>
      <mesh>
        <sphereGeometry args={[selected?0.055:0.027,16,16]}/>
        <meshBasicMaterial color={selected?"#ffffff":"#42d6ff"}/>
      </mesh>
      <mesh>
        <sphereGeometry args={[selected?0.12:0.065,16,16]}/>
        <meshBasicMaterial color={selected?"#a78bfa":"#32c9ff"} transparent opacity={0.16}/>
      </mesh>
    </group>
  );
}

function Scene({objects,selectedId,onSelect}:{objects:SpaceObject[];selectedId:string;onSelect:(id:string)=>void}) {
  return (
    <>
      <ambientLight intensity={0.65}/>
      <directionalLight position={[4,3,5]} intensity={2.5} color="#b8ddff"/>
      <pointLight position={[-4,-2,-3]} intensity={12} color="#347aff"/>
      <Stars radius={100} depth={55} count={2800} factor={3} saturation={0.45} fade speed={0.35}/>
      <Suspense fallback={null}><Earth/></Suspense>
      {objects.slice(0,100).map(object=>(
        <group key={object.id}>
          <OrbitPath object={object} selected={selectedId===object.id}/>
          <SatelliteMarker object={object} selected={selectedId===object.id} onSelect={onSelect}/>
        </group>
      ))}
      <OrbitControls enablePan={false} minDistance={3.1} maxDistance={7} autoRotate autoRotateSpeed={0.2}/>
    </>
  );
}

export default function Globe({objects=[],selectedId="",onSelect=()=>{}}:{objects?:SpaceObject[];selectedId?:string;onSelect?:(id:string)=>void}) {
  return (
    <div className="globe-canvas">
      <Canvas camera={{position:[0,0,5.2],fov:42}} dpr={[1,2]} gl={{antialias:true,alpha:true}}>
        <Scene objects={objects} selectedId={selectedId} onSelect={onSelect}/>
      </Canvas>
    </div>
  );
}