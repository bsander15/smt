import React, { useRef, useEffect, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Environment, useGLTF } from '@react-three/drei';
import * as THREE from 'three';



// Aircraft Model Component
function AircraftModel({ surfaceAnimations, highlightedSurfaces = [], aircraftSurfaces = [] }) {
  const modelRef = useRef();
  const [meshes, setMeshes] = useState({});
  const [modelError, setModelError] = useState(null);
  
  // Load the GLTF model using drei's useGLTF hook with error handling
  let scene, error;
  try {
    const gltfResult = useGLTF('/3d/spx.gltf');
    scene = gltfResult.scene;
    error = gltfResult.error;
  } catch (loadError) {
    console.error('Error loading 3D model:', loadError);
    setModelError(loadError);
  }

  // Handle GLTF loading errors
  useEffect(() => {
    if (error) {
      console.error('GLTF loading error:', error);
      setModelError(error);
      
      // Log to electron for debugging
      if (window.electronAPI && window.electronAPI.logError) {
        window.electronAPI.logError(`3D Model loading error: ${error.message || error}`);
      }
    }
  }, [error]);
  
  // Process the loaded model
  useEffect(() => {
    if (scene && !modelError) {
      try {
        // Map meshes by name for surface identification
        const meshMap = {};
        const meshNames = [];
        scene.traverse((child) => {
          if (child.isMesh) {
            meshMap[child.name] = child;
            meshNames.push(child.name);
            
            // Store original material for later restoration
            if (child.material) {
              child.userData.originalMaterial = child.material.clone();
            }

            // Store original transform data for hinge-based animation
            if (child.matrix) {
              child.userData.originalMatrix = child.matrix.clone();
            }
            if (child.position) {
              child.userData.originalPosition = child.position.clone();
            }
            if (child.rotation) {
              child.userData.originalRotation = {
                x: child.rotation.x,
                y: child.rotation.y,
                z: child.rotation.z
              };
            }

            // Define hinge axes for each surface type
            const surfaceName = child.name.toLowerCase();
            if (surfaceName.includes('aileron')) {
              // Ailerons rotate around their trailing edge (Y-axis)
              child.userData.hingeAxis = new THREE.Vector3(0, 1, 0);
              child.userData.hingePivot = new THREE.Vector3(
                surfaceName.includes('left') ? -0.5 : 0.5, 0, -0.2
              );
            } else if (surfaceName.includes('ruddervator')) {
              // Ruddervators rotate around their hinge line (varies by surface)
              child.userData.hingeAxis = new THREE.Vector3(
                surfaceName.includes('left') ? -0.7 : 0.7, 0.7, 0
              ).normalize();
              child.userData.hingePivot = new THREE.Vector3(
                surfaceName.includes('left') ? -0.3 : 0.3, 0, -0.8
              );
            } else if (surfaceName.includes('flap')) {
              // Flaps rotate around their attachment point (Y-axis)
              child.userData.hingeAxis = new THREE.Vector3(0, 1, 0);
              child.userData.hingePivot = new THREE.Vector3(
                surfaceName.includes('left') ? -0.4 : 0.4, 0, 0.1
              );
            } else if (surfaceName.includes('rudder') && !surfaceName.includes('ruddervator')) {
              // Pure rudders rotate around Z-axis
              child.userData.hingeAxis = new THREE.Vector3(0, 0, 1);
              child.userData.hingePivot = new THREE.Vector3(0, 0, -0.9);
            }

            // Override with GLTF matrix data if available (from CAD hinge definitions)
            if (child.matrix && !child.matrix.equals(new THREE.Matrix4())) {
              // Extract position and rotation from transformation matrix
              const position = new THREE.Vector3();
              const rotation = new THREE.Quaternion();
              const scale = new THREE.Vector3();
              child.matrix.decompose(position, rotation, scale);
              
              // Use matrix position as hinge pivot point
              child.userData.hingePivot = position;
              
              // Extract hinge axis from rotation (assuming Y-axis is hinge for most surfaces)
              const hingeAxisLocal = new THREE.Vector3(0, 1, 0);
              hingeAxisLocal.applyQuaternion(rotation);
              child.userData.hingeAxis = hingeAxisLocal.normalize();
            }
          }
        });
        setMeshes(meshMap);
      } catch (processingError) {
        console.error('Error processing 3D model:', processingError);
        setModelError(processingError);
        
        // Log to electron for debugging
        if (window.electronAPI && window.electronAPI.logError) {
          window.electronAPI.logError(`3D Model processing error: ${processingError.message}`);
        }
      }
    }
  }, [scene, modelError]);

  // Animation frame update with error handling
  useFrame((state, delta) => {
    try {
      // Surface animations are disabled - only highlighting is active
      // The manual control commands still work to control the real aircraft
      // but the 3D model surfaces will remain static for clearer visualization
      
      // Note: Surface highlighting is handled separately in the useEffect below
      // and will continue to work based on currentTestItem and highlightedSurfaces
    } catch (animationError) {
      console.error('Error during frame update:', animationError);
      
      // Log to electron for debugging
      if (window.electronAPI && window.electronAPI.logError) {
        window.electronAPI.logError(`3D Frame update error: ${animationError.message}`);
      }
    }
  });

  

  // Update surface highlighting with error handling
  useEffect(() => {
    try {
      if (meshes && Object.keys(meshes).length > 0 && !modelError) {
        // First, reset ALL meshes to original materials
        Object.entries(meshes).forEach(([name, mesh]) => {
          if (mesh && mesh.userData && mesh.userData.originalMaterial) {
            mesh.material = mesh.userData.originalMaterial;
          }
        });
        
        // Then apply highlighting to all surfaces in the array
        if (highlightedSurfaces && highlightedSurfaces.length > 0) {
          highlightedSurfaces.forEach(surfaceName => {
            // Direct mesh lookup since names now match
            if (meshes[surfaceName]) {
              const mesh = meshes[surfaceName];
              
              // Apply consistent orange highlighting
              if (mesh && mesh.userData && mesh.userData.originalMaterial) {
                const highlightMaterial = mesh.userData.originalMaterial.clone();
                
                // Use rf-orange color (#FF6B35) for consistent highlighting
                const rfOrange = new THREE.Color(0xFF6B35);
                
                // Set the material to a bright orange
                highlightMaterial.color = rfOrange.clone();
                highlightMaterial.emissive = rfOrange.clone().multiplyScalar(0.3);
                highlightMaterial.emissiveIntensity = 0.6;
                
                // Make it slightly transparent for a glow effect
                highlightMaterial.transparent = true;
                highlightMaterial.opacity = 0.9;
                
                // Ensure it's visible
                highlightMaterial.metalness = 0.1;
                highlightMaterial.roughness = 0.3;
                
                mesh.material = highlightMaterial;
              }
            }
          });
        }
      }
    } catch (highlightError) {
      console.error('Error during surface highlighting:', highlightError);
      
      // Log to electron for debugging
      if (window.electronAPI && window.electronAPI.logError) {
        window.electronAPI.logError(`3D Highlighting error: ${highlightError.message}`);
      }
    }
  }, [highlightedSurfaces, meshes, modelError]);

  // Handle error states
  if (modelError) {
    return (
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[2, 1, 4]} />
        <meshStandardMaterial color="#444444" />
      </mesh>
    );
  }

  // Only render Three.js objects here
  if (!scene) {
    return null;
  }

  return (
    <primitive 
      ref={modelRef} 
      object={scene} 
      scale={[2, 2, 2]} 
      position={[0, 0, 0]} 
    />
  );
}

// Error Boundary for Canvas component
function CanvasErrorBoundary({ children, onError }) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {

    // Listen for WebGL context lost events
    const handleContextLost = (event) => {
      event.preventDefault();
      console.error('WebGL context lost');
      setHasError(true);
      if (onError) onError(new Error('WebGL context lost'));
    };

    window.addEventListener('webglcontextlost', handleContextLost);
    
    return () => {
      window.removeEventListener('webglcontextlost', handleContextLost);
    };
  }, [onError]);

  if (hasError) {
    return (
      <div className="w-full h-full bg-gray-900 rounded-xl overflow-hidden border border-gray-700 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="text-red-400 text-lg">3D Rendering Error</div>
          <div className="text-gray-400 text-sm">The 3D model could not be displayed</div>
          <button 
            onClick={() => setHasError(false)}
            className="px-4 py-2 bg-orange-600 text-white rounded-lg text-sm hover:bg-orange-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return children;
}

// Main 3D Viewer Component
export default function Aircraft3DViewer({ 
  surfaceAnimations = {}, 
  highlightedSurfaces = [],
  activeKeys = new Set(),
  aircraftSurfaces = []
}) {
  const [isLoading, setIsLoading] = useState(true);
  const [viewerError, setViewerError] = useState(null);
  
  // Handle loading state
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 2000); // Give it 2 seconds to load
    
    return () => clearTimeout(timer);
  }, []);

  // Handle viewer errors
  const handleViewerError = (error) => {
    console.error('3D Viewer Error:', error);
    setViewerError(error);
    
    // Log to electron for debugging
    if (window.electronAPI && window.electronAPI.logError) {
      window.electronAPI.logError(`3D Viewer error: ${error.message}`);
    }
  };
  
  // Show error state
  if (viewerError) {
    return (
      <div className="w-full h-full bg-gray-900 rounded-xl overflow-hidden border border-gray-700 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="text-red-400 text-lg">3D Model Error</div>
          <div className="text-gray-400 text-sm">Unable to load aircraft model</div>
          <div className="text-xs text-gray-500 max-w-md">{viewerError.message}</div>
          <button 
            onClick={() => {
              setViewerError(null);
              setIsLoading(true);
            }}
            className="px-4 py-2 bg-orange-600 text-white rounded-lg text-sm hover:bg-orange-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }
  
  // Show loading state
  if (isLoading) {
    return (
      <div className="w-full h-full bg-gray-900 rounded-xl overflow-hidden border border-gray-700 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-orange-500/20 border-t-orange-500 rounded-full animate-spin mx-auto"></div>
          <div className="text-gray-400 text-sm">Loading 3D Model...</div>
        </div>
      </div>
    );
  }
  
  return (
    <div 
      className="w-full h-full bg-gray-900 rounded-xl overflow-hidden border border-gray-700"
      tabIndex={0}
      style={{ outline: 'none' }}
    >
      <CanvasErrorBoundary onError={handleViewerError}>
        <Canvas
          camera={{ position: [8, 5, 8], fov: 50 }}
          style={{ background: '#111827' }}
          onCreated={() => setIsLoading(false)}
          onError={handleViewerError}
        >
          {/* Camera Controls */}
          <OrbitControls 
            enablePan={true}
            enableZoom={true}
            enableRotate={true}
            dampingFactor={0.05}
            maxDistance={20}
            minDistance={3}
          />
          
          {/* Lighting */}
          <ambientLight intensity={0.4} />
          <directionalLight 
            position={[10, 10, 5]} 
            intensity={1} 
            castShadow 
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <pointLight position={[-10, -10, -10]} intensity={0.3} />
          
          {/* Environment */}
          <Environment preset="sunset" />
          
          {/* Aircraft Model */}
          <AircraftModel 
            surfaceAnimations={surfaceAnimations}
            highlightedSurfaces={highlightedSurfaces}
            aircraftSurfaces={aircraftSurfaces}
          />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}

// Preload the GLTF model for better performance
useGLTF.preload('/3d/spx.gltf'); 