/**
 * 3D Library View
 * Displays books from the database as 3D Book3D components in a spatial arrangement
 */

import React, { useState, useEffect, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, Text, ContactShadows, PerspectiveCamera } from '@react-three/drei';
import { Book3D, type BookData } from '../widgets/builtin/spatial/Library/Book3D';
import { BookCollectionService, type Book } from '../services/BookCollectionService';

// ============================================================================
// Types
// ============================================================================

type LayoutType = 'shelf' | 'grid' | 'floating';

interface Library3DViewProps {
  collectionId?: string;
  layout?: LayoutType;
  booksPerShelf?: number;
}

// ============================================================================
// Main Component
// ============================================================================

export const Library3DView: React.FC<Library3DViewProps> = ({
  collectionId,
  layout = 'shelf',
  booksPerShelf = 8,
}) => {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);

  useEffect(() => {
    loadBooks();
  }, [collectionId]);

  const loadBooks = async () => {
    try {
      setLoading(true);
      setError(null);

      const data = collectionId
        ? await BookCollectionService.getBooksByCollection(collectionId)
        : await BookCollectionService.getBooks();

      setBooks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load books');
      console.error('[3DLibrary] Error loading books:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-900 text-white">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p>Loading 3D library...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-900 text-white">
        <div className="text-center">
          <p className="text-red-500 text-xl mb-4">⚠️ Error</p>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (books.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-900 text-white">
        <div className="text-center">
          <p className="text-6xl mb-4">📚</p>
          <p className="text-xl">No books in your library yet</p>
          <p className="text-sm text-gray-400 mt-2">Add books to see them in 3D!</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative">
      {/* 3D Canvas */}
      <Canvas shadows>
        <PerspectiveCamera makeDefault position={[0, 2, 10]} />
        <ambientLight intensity={0.5} />
        <directionalLight
          position={[10, 10, 5]}
          intensity={1}
          castShadow
          shadow-mapSize={[2048, 2048]}
        />
        <pointLight position={[-10, 5, -10]} intensity={0.3} color="#b8ceff" />

        <Environment preset="studio" />

        <Suspense fallback={<LoadingFallback />}>
          {layout === 'shelf' ? (
            <ShelfLayout
              books={books}
              booksPerShelf={booksPerShelf}
              onBookClick={setSelectedBook}
            />
          ) : layout === 'grid' ? (
            <GridLayout books={books} onBookClick={setSelectedBook} />
          ) : (
            <FloatingLayout books={books} onBookClick={setSelectedBook} />
          )}
        </Suspense>

        <ContactShadows
          position={[0, -0.5, 0]}
          opacity={0.4}
          scale={50}
          blur={2}
          far={10}
        />

        <OrbitControls
          enablePan={true}
          enableZoom={true}
          enableRotate={true}
          minDistance={5}
          maxDistance={30}
          maxPolarAngle={Math.PI / 2}
        />
      </Canvas>

      {/* UI Overlay */}
      <div className="absolute top-4 left-4 bg-gray-900/90 text-white px-4 py-3 rounded-lg backdrop-blur-sm">
        <div className="text-sm font-semibold mb-1">📚 Your Library</div>
        <div className="text-xs text-gray-400">{books.length} books</div>
      </div>

      {/* Selected Book Info */}
      {selectedBook && (
        <div className="absolute bottom-4 left-4 right-4 bg-gray-900/95 text-white p-4 rounded-lg backdrop-blur-sm max-w-md">
          <button
            onClick={() => setSelectedBook(null)}
            className="absolute top-2 right-2 text-gray-400 hover:text-white"
          >
            ✕
          </button>
          <h3 className="font-bold text-lg mb-1">{selectedBook.title}</h3>
          {selectedBook.author && (
            <p className="text-sm text-gray-400 mb-2">by {selectedBook.author}</p>
          )}
          {selectedBook.rating && (
            <div className="text-sm mb-2">
              {'★'.repeat(Math.floor(selectedBook.rating))}
              {'☆'.repeat(5 - Math.floor(selectedBook.rating))}
              <span className="ml-2 text-gray-400">{selectedBook.rating}/5</span>
            </div>
          )}
          {selectedBook.summary && (
            <p className="text-xs text-gray-300 line-clamp-3">{selectedBook.summary}</p>
          )}
          {selectedBook.page_count && (
            <p className="text-xs text-gray-500 mt-2">{selectedBook.page_count} pages</p>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Layout Components
// ============================================================================

interface LayoutProps {
  books: Book[];
  booksPerShelf?: number;
  onBookClick: (book: Book) => void;
}

/**
 * Shelf Layout - Books arranged on horizontal shelves
 */
const ShelfLayout: React.FC<LayoutProps> = ({ books, booksPerShelf = 8, onBookClick }) => {
  const shelves = Math.ceil(books.length / booksPerShelf);
  const shelfSpacing = 2.5;
  const bookSpacing = 1.2;

  return (
    <group>
      {Array.from({ length: shelves }).map((_, shelfIndex) => {
        const shelfBooks = books.slice(
          shelfIndex * booksPerShelf,
          (shelfIndex + 1) * booksPerShelf
        );
        const shelfY = -shelfIndex * shelfSpacing;

        return (
          <group key={shelfIndex} position={[0, shelfY, 0]}>
            {/* Shelf board */}
            <mesh position={[0, -0.5, 0]} receiveShadow>
              <boxGeometry args={[booksPerShelf * bookSpacing, 0.1, 0.8]} />
              <meshStandardMaterial color="#8b4513" roughness={0.8} />
            </mesh>

            {/* Books on shelf */}
            {shelfBooks.map((book, bookIndex) => {
              const x = (bookIndex - shelfBooks.length / 2) * bookSpacing + bookSpacing / 2;
              const bookData = convertToBookData(book);

              return (
                <group
                  key={book.id}
                  onClick={() => onBookClick(book)}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    document.body.style.cursor = 'pointer';
                  }}
                  onPointerOut={() => {
                    document.body.style.cursor = 'default';
                  }}
                >
                  <Book3D
                    data={bookData}
                    position={[x, 0, 0]}
                    rotation={[0, 0, 0]}
                    scale={0.8}
                    castShadow
                    receiveShadow
                  />
                </group>
              );
            })}
          </group>
        );
      })}

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -shelves * shelfSpacing - 0.5, 0]} receiveShadow>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.9} />
      </mesh>
    </group>
  );
};

/**
 * Grid Layout - Books arranged in a flat grid
 */
const GridLayout: React.FC<LayoutProps> = ({ books, onBookClick }) => {
  const columns = Math.ceil(Math.sqrt(books.length));
  const spacing = 1.5;

  return (
    <group>
      {books.map((book, index) => {
        const row = Math.floor(index / columns);
        const col = index % columns;
        const x = (col - columns / 2) * spacing;
        const z = (row - columns / 2) * spacing;
        const bookData = convertToBookData(book);

        return (
          <group
            key={book.id}
            onClick={() => onBookClick(book)}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'default';
            }}
          >
            <Book3D
              data={bookData}
              position={[x, 0, z]}
              rotation={[-Math.PI / 8, 0, 0]}
              scale={0.8}
              castShadow
              receiveShadow
            />
          </group>
        );
      })}

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]} receiveShadow>
        <planeGeometry args={[100, 100]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.9} />
      </mesh>
    </group>
  );
};

/**
 * Floating Layout - Books floating in space in a circular arrangement
 */
const FloatingLayout: React.FC<LayoutProps> = ({ books, onBookClick }) => {
  const radius = 5;

  return (
    <group>
      {books.map((book, index) => {
        const angle = (index / books.length) * Math.PI * 2;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const y = Math.sin(angle * 3) * 1; // Varying heights
        const bookData = convertToBookData(book);

        return (
          <group
            key={book.id}
            onClick={() => onBookClick(book)}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'default';
            }}
          >
            <Book3D
              data={bookData}
              position={[x, y, z]}
              rotation={[0, angle + Math.PI / 2, 0]}
              scale={0.7}
              castShadow
              receiveShadow
            />
          </group>
        );
      })}
    </group>
  );
};

// ============================================================================
// Helper Components
// ============================================================================

const LoadingFallback: React.FC = () => {
  return (
    <Text position={[0, 0, 0]} fontSize={0.5} color="white">
      Loading books...
    </Text>
  );
};

// ============================================================================
// Utilities
// ============================================================================

/**
 * Convert database Book to Book3D BookData format
 */
function convertToBookData(book: Book): BookData {
  return {
    title: book.title,
    author: book.author,
    coverUrl: book.cover_url,
    summary: book.summary,
    rating: book.rating,
    genre: book.genre,
    isbn: book.isbn,
    pageCount: book.page_count,
    autoExtractColors: !!book.cover_url,
  };
}

export default Library3DView;
