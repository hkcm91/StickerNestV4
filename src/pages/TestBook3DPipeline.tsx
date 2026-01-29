/**
 * Test Page: Book3D Pipeline Validation
 *
 * Proves the data-driven 3D book loading pipeline works:
 * 1. GLB loads correctly from public/models/book.glb
 * 2. Materials can be accessed and modified
 * 3. Cover texture can be applied from URL
 * 4. Colors can be changed programmatically
 * 5. Thickness scales based on page count
 *
 * NO shelves, NO rooms, NO API integration.
 * Just one book, driven by data.
 */

import React, { useRef, useState, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, Text, ContactShadows } from '@react-three/drei';
import { Book3D, BookData, Book3DRef } from '../widgets/builtin/spatial/Library/Book3D';

// ============================================================================
// Test Data
// ============================================================================

const TEST_BOOK_DATA: BookData = {
  title: 'The Great Adventure',
  author: 'Jane Doe',
  coverUrl: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&h=600&fit=crop',
  pageCount: 320,
  summary: 'An epic tale of courage, friendship, and discovery that spans across continents and generations. Follow the journey of heroes as they face impossible odds and discover the true meaning of adventure.',
  rating: 4.5,
  genre: 'Adventure Fiction',
  isbn: '978-0-123456-78-9',
  autoExtractColors: true, // Will auto-extract colors from cover
  // spineColor: '#8b4513', // Optional - will be auto-extracted if not provided
  // backColor: '#654321', // Optional - will be auto-extracted if not provided
};

// Alternative test covers
const TEST_COVERS = [
  {
    name: 'Unsplash Book',
    url: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&h=600&fit=crop',
  },
  {
    name: 'Gradient',
    url: 'data:image/svg+xml,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600">' +
      '<defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">' +
      '<stop offset="0%" style="stop-color:#667eea"/>' +
      '<stop offset="100%" style="stop-color:#764ba2"/>' +
      '</linearGradient></defs>' +
      '<rect fill="url(#g)" width="400" height="600"/>' +
      '<text x="200" y="300" text-anchor="middle" fill="white" font-size="40">My Book</text>' +
      '</svg>'
    ),
  },
  {
    name: 'Sci-Fi',
    url: 'data:image/svg+xml,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600">' +
      '<rect fill="#0a192f" width="400" height="600"/>' +
      '<circle cx="200" cy="200" r="80" fill="none" stroke="#64ffda" stroke-width="2"/>' +
      '<circle cx="200" cy="200" r="60" fill="none" stroke="#64ffda" stroke-width="1" opacity="0.5"/>' +
      '<text x="200" y="450" text-anchor="middle" fill="#64ffda" font-size="30">FUTURE</text>' +
      '</svg>'
    ),
  },
];

// ============================================================================
// Scene Component (runs inside Canvas)
// ============================================================================

interface BookSceneProps {
  bookData: BookData;
  bookRef: React.RefObject<Book3DRef>;
}

function BookScene({ bookData, bookRef }: BookSceneProps) {
  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.4} />
      <directionalLight
        position={[5, 10, 5]}
        intensity={1}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <pointLight position={[-5, 5, -5]} intensity={0.3} color="#b8ceff" />

      {/* Environment for reflections */}
      <Environment preset="studio" />

      {/* The Book - this is what we're testing */}
      <Suspense fallback={<LoadingFallback />}>
        <Book3D
          ref={bookRef}
          data={bookData}
          position={[0, 0, 0]}
          rotation={[-Math.PI / 8, Math.PI / 6, 0]} // Slight tilt for visibility
          scale={5} // Scale up for easier viewing
          castShadow
          receiveShadow
        />
      </Suspense>

      {/* Ground shadow */}
      <ContactShadows
        position={[0, -0.5, 0]}
        opacity={0.4}
        scale={5}
        blur={2}
        far={4}
      />

      {/* Floor grid for reference */}
      <gridHelper args={[10, 10, '#374151', '#1f2937']} position={[0, -0.5, 0]} />

      {/* Camera controls */}
      <OrbitControls
        enableDamping
        dampingFactor={0.05}
        minDistance={1}
        maxDistance={10}
        target={[0, 0.5, 0]}
      />
    </>
  );
}

function LoadingFallback() {
  return (
    <Text
      position={[0, 0, 0]}
      fontSize={0.3}
      color="#8b5cf6"
      anchorX="center"
      anchorY="middle"
    >
      Loading Book...
    </Text>
  );
}

// ============================================================================
// Control Panel Component
// ============================================================================

interface ControlPanelProps {
  bookRef: React.RefObject<Book3DRef>;
  currentData: BookData;
  setCurrentData: (data: BookData) => void;
}

function ControlPanel({ bookRef, currentData, setCurrentData }: ControlPanelProps) {
  const [pageCount, setPageCount] = useState(currentData.pageCount || 300);
  const [spineColor, setSpineColor] = useState(currentData.spineColor || '#8b4513');
  const [backColor, setBackColor] = useState(currentData.backColor || '#654321');
  const [logs, setLogs] = useState<string[]>([]);

  const log = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev.slice(-20), `[${timestamp}] ${message}`]);
  };

  const handlePageCountChange = (count: number) => {
    setPageCount(count);
    bookRef.current?.updatePageCount(count);
    log(`Page count updated: ${count}`);
  };

  const handleColorsChange = (spine: string, back: string) => {
    setSpineColor(spine);
    setBackColor(back);
    bookRef.current?.updateColors(spine, back);
    log(`Colors updated: spine=${spine}, back=${back}`);
  };

  const handleCoverChange = (url: string, name: string) => {
    bookRef.current?.updateCover(url);
    log(`Cover changed: ${name}`);
  };

  return (
    <div className="absolute top-0 right-0 w-80 h-full bg-gray-900/95 border-l border-gray-700 p-4 overflow-y-auto">
      <h2 className="text-xl font-bold text-white mb-4">Book3D Pipeline Test</h2>

      {/* Current Data Display */}
      <div className="mb-6 p-3 bg-gray-800 rounded-lg">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">Current Book Data</h3>
        <pre className="text-xs text-green-400 overflow-x-auto">
          {JSON.stringify(
            {
              title: currentData.title,
              pageCount,
              spineColor,
              backColor,
            },
            null,
            2
          )}
        </pre>
      </div>

      {/* Cover Selection */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">Cover Texture</h3>
        <div className="space-y-2">
          {TEST_COVERS.map((cover) => (
            <button
              key={cover.name}
              onClick={() => handleCoverChange(cover.url, cover.name)}
              className="w-full px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded transition-colors"
            >
              {cover.name}
            </button>
          ))}
        </div>
      </div>

      {/* Page Count Slider */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">
          Page Count: {pageCount}
        </h3>
        <input
          type="range"
          min="50"
          max="800"
          value={pageCount}
          onChange={(e) => handlePageCountChange(parseInt(e.target.value))}
          className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
        />
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>50</span>
          <span>800</span>
        </div>
      </div>

      {/* Color Controls */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">Colors</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Spine</label>
            <input
              type="color"
              value={spineColor}
              onChange={(e) => handleColorsChange(e.target.value, backColor)}
              className="w-full h-8 rounded cursor-pointer"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Back</label>
            <input
              type="color"
              value={backColor}
              onChange={(e) => handleColorsChange(spineColor, e.target.value)}
              className="w-full h-8 rounded cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Spine Text Controls */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">Spine Text</h3>
        <button
          onClick={() => {
            bookRef.current?.updateSpineText('The Great Adventure', 'Jane Doe');
            setLog('Spine text updated with title and author');
          }}
          className="w-full px-3 py-2 bg-purple-700 hover:bg-purple-600 text-white text-sm rounded transition-colors"
        >
          Add Spine Text
        </button>
      </div>

      {/* Back Cover Metadata */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">Back Cover</h3>
        <button
          onClick={() => {
            bookRef.current?.updateBackCover({
              title: 'The Great Adventure',
              author: 'Jane Doe',
              summary: 'An epic tale of courage, friendship, and discovery that spans across continents and generations.',
              rating: 4.5,
              genre: 'Adventure Fiction',
              isbn: '978-0-123456-78-9',
              backgroundColor: backColor,
              textColor: '#e0e0e0',
            });
            setLog('Back cover updated with full metadata');
          }}
          className="w-full px-3 py-2 bg-indigo-700 hover:bg-indigo-600 text-white text-sm rounded transition-colors"
        >
          Add Back Cover Data
        </button>
      </div>

      {/* Auto Color Extraction */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">Auto Color</h3>
        <button
          onClick={() => {
            if (currentCover) {
              bookRef.current?.updateCover(currentCover, true);
              setLog('Auto-extracting colors from cover...');
            }
          }}
          className="w-full px-3 py-2 bg-green-700 hover:bg-green-600 text-white text-sm rounded transition-colors"
        >
          Extract Colors from Cover
        </button>
      </div>

      {/* Quick Presets */}
      <div className="mb-6">
        <h3 className="text-sm font-semibold text-gray-400 mb-2">Quick Presets</h3>
        <div className="space-y-2">
          <button
            onClick={() => {
              handleColorsChange('#8b4513', '#654321');
              handlePageCountChange(300);
            }}
            className="w-full px-3 py-2 bg-amber-700 hover:bg-amber-600 text-white text-sm rounded transition-colors"
          >
            Classic Brown (300pp)
          </button>
          <button
            onClick={() => {
              handleColorsChange('#1e3a5f', '#0d1b2a');
              handlePageCountChange(600);
            }}
            className="w-full px-3 py-2 bg-blue-700 hover:bg-blue-600 text-white text-sm rounded transition-colors"
          >
            Navy Thick (600pp)
          </button>
          <button
            onClick={() => {
              handleColorsChange('#2d2d2d', '#1a1a1a');
              handlePageCountChange(150);
            }}
            className="w-full px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded transition-colors"
          >
            Black Slim (150pp)
          </button>
          <button
            onClick={() => {
              bookRef.current?.updateBookData({
                ...TEST_BOOK_DATA,
                coverUrl: currentCover || TEST_BOOK_DATA.coverUrl,
              });
              setLog('Applied full book data with all metadata');
            }}
            className="w-full px-3 py-2 bg-teal-700 hover:bg-teal-600 text-white text-sm rounded transition-colors"
          >
            Load Full Data (All Features)
          </button>
        </div>
      </div>

      {/* Debug Log */}
      <div>
        <h3 className="text-sm font-semibold text-gray-400 mb-2">Debug Log</h3>
        <div className="h-40 overflow-y-auto bg-gray-800 rounded-lg p-2 font-mono text-xs text-gray-300">
          {logs.length === 0 ? (
            <span className="text-gray-500">Waiting for interactions...</span>
          ) : (
            logs.map((log, i) => (
              <div key={i} className="py-0.5">
                {log}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Main Page Component
// ============================================================================

export function TestBook3DPipeline() {
  const bookRef = useRef<Book3DRef>(null);
  const [bookData, setBookData] = useState<BookData>(TEST_BOOK_DATA);

  return (
    <div className="w-full h-screen bg-gray-950 relative">
      {/* Header */}
      <div className="absolute top-4 left-4 z-10">
        <h1 className="text-2xl font-bold text-white">Book3D Pipeline Test</h1>
        <p className="text-sm text-gray-400">
          Validating: GLB loading → Material binding → Texture application → Parametric sizing
        </p>
      </div>

      {/* 3D Canvas */}
      <Canvas
        shadows
        camera={{
          position: [2, 2, 3],
          fov: 50,
          near: 0.1,
          far: 100,
        }}
        gl={{
          antialias: true,
          toneMapping: 3, // ACESFilmicToneMapping
          toneMappingExposure: 1,
        }}
      >
        <color attach="background" args={['#0a0a0f']} />
        <fog attach="fog" args={['#0a0a0f', 8, 20]} />
        <BookScene bookData={bookData} bookRef={bookRef} />
      </Canvas>

      {/* Control Panel */}
      <ControlPanel
        bookRef={bookRef}
        currentData={bookData}
        setCurrentData={setBookData}
      />

      {/* Status Badge */}
      <div className="absolute bottom-4 left-4 flex items-center gap-2 bg-gray-800/80 px-3 py-2 rounded-lg">
        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
        <span className="text-sm text-gray-300">Pipeline Active</span>
      </div>
    </div>
  );
}

export default TestBook3DPipeline;
