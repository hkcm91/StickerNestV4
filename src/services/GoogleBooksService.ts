/**
 * Google Books API Service
 * Search for books and retrieve detailed metadata from Google Books
 */

export interface GoogleBook {
  id: string;
  title: string;
  authors?: string[];
  description?: string;
  publishedDate?: string;
  publisher?: string;
  pageCount?: number;
  categories?: string[];
  imageLinks?: {
    thumbnail?: string;
    smallThumbnail?: string;
    small?: string;
    medium?: string;
    large?: string;
  };
  industryIdentifiers?: Array<{
    type: 'ISBN_10' | 'ISBN_13' | 'ISSN' | 'OTHER';
    identifier: string;
  }>;
  averageRating?: number;
  ratingsCount?: number;
  language?: string;
  previewLink?: string;
  infoLink?: string;
}

export interface GoogleBooksSearchResult {
  items: GoogleBook[];
  totalItems: number;
}

export class GoogleBooksService {
  private static readonly BASE_URL = 'https://www.googleapis.com/books/v1';
  private static readonly API_KEY = import.meta.env.VITE_GOOGLE_BOOKS_API_KEY || '';

  /**
   * Search for books by query
   * @param query - Search query (title, author, ISBN, etc.)
   * @param maxResults - Maximum number of results (default: 10, max: 40)
   * @param startIndex - Starting index for pagination
   */
  static async searchBooks(
    query: string,
    maxResults = 10,
    startIndex = 0
  ): Promise<GoogleBooksSearchResult> {
    try {
      const params = new URLSearchParams({
        q: query,
        maxResults: String(Math.min(maxResults, 40)),
        startIndex: String(startIndex),
        printType: 'books',
        ...(this.API_KEY && { key: this.API_KEY }),
      });

      const response = await fetch(`${this.BASE_URL}/volumes?${params}`);

      if (!response.ok) {
        throw new Error(`Google Books API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();

      return {
        items: (data.items || []).map((item: any) => this.mapBookData(item)),
        totalItems: data.totalItems || 0,
      };
    } catch (error) {
      console.error('[GoogleBooks] Search error:', error);
      throw error;
    }
  }

  /**
   * Search by ISBN
   */
  static async searchByISBN(isbn: string): Promise<GoogleBook | null> {
    const result = await this.searchBooks(`isbn:${isbn}`, 1);
    return result.items[0] || null;
  }

  /**
   * Search by title
   */
  static async searchByTitle(title: string, maxResults = 10): Promise<GoogleBooksSearchResult> {
    return this.searchBooks(`intitle:${title}`, maxResults);
  }

  /**
   * Search by author
   */
  static async searchByAuthor(author: string, maxResults = 10): Promise<GoogleBooksSearchResult> {
    return this.searchBooks(`inauthor:${author}`, maxResults);
  }

  /**
   * Get a specific book by Google Books ID
   */
  static async getBook(bookId: string): Promise<GoogleBook> {
    try {
      const params = new URLSearchParams({
        ...(this.API_KEY && { key: this.API_KEY }),
      });

      const response = await fetch(`${this.BASE_URL}/volumes/${bookId}?${params}`);

      if (!response.ok) {
        throw new Error(`Google Books API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      return this.mapBookData(data);
    } catch (error) {
      console.error('[GoogleBooks] Get book error:', error);
      throw error;
    }
  }

  /**
   * Map Google Books API response to our GoogleBook format
   */
  private static mapBookData(item: any): GoogleBook {
    const volumeInfo = item.volumeInfo || {};

    return {
      id: item.id,
      title: volumeInfo.title || 'Untitled',
      authors: volumeInfo.authors,
      description: volumeInfo.description,
      publishedDate: volumeInfo.publishedDate,
      publisher: volumeInfo.publisher,
      pageCount: volumeInfo.pageCount,
      categories: volumeInfo.categories,
      imageLinks: volumeInfo.imageLinks,
      industryIdentifiers: volumeInfo.industryIdentifiers,
      averageRating: volumeInfo.averageRating,
      ratingsCount: volumeInfo.ratingsCount,
      language: volumeInfo.language,
      previewLink: volumeInfo.previewLink,
      infoLink: volumeInfo.infoLink,
    };
  }

  /**
   * Get the best quality cover image URL
   */
  static getBestCoverImage(book: GoogleBook): string | null {
    const links = book.imageLinks;
    if (!links) return null;

    // Prefer higher quality images
    return (
      links.large ||
      links.medium ||
      links.small ||
      links.thumbnail ||
      links.smallThumbnail ||
      null
    );
  }

  /**
   * Get ISBN-13 or ISBN-10
   */
  static getISBN(book: GoogleBook): string | null {
    if (!book.industryIdentifiers) return null;

    // Prefer ISBN-13
    const isbn13 = book.industryIdentifiers.find((id) => id.type === 'ISBN_13');
    if (isbn13) return isbn13.identifier;

    // Fallback to ISBN-10
    const isbn10 = book.industryIdentifiers.find((id) => id.type === 'ISBN_10');
    return isbn10?.identifier || null;
  }

  /**
   * Get primary author
   */
  static getPrimaryAuthor(book: GoogleBook): string | null {
    return book.authors?.[0] || null;
  }

  /**
   * Get all authors as comma-separated string
   */
  static getAuthorsString(book: GoogleBook): string | null {
    return book.authors?.join(', ') || null;
  }

  /**
   * Get primary category/genre
   */
  static getPrimaryCategory(book: GoogleBook): string | null {
    return book.categories?.[0] || null;
  }

  /**
   * Convert GoogleBook to database Book format
   */
  static toBookData(googleBook: GoogleBook): {
    title: string;
    author?: string;
    isbn?: string;
    cover_url?: string;
    summary?: string;
    genre?: string;
    page_count?: number;
    published_year?: number;
    publisher?: string;
    language?: string;
    rating?: number;
  } {
    const coverUrl = this.getBestCoverImage(googleBook);
    const isbn = this.getISBN(googleBook);
    const author = this.getAuthorsString(googleBook);
    const genre = this.getPrimaryCategory(googleBook);
    const publishedYear = googleBook.publishedDate
      ? parseInt(googleBook.publishedDate.split('-')[0], 10)
      : undefined;

    return {
      title: googleBook.title,
      author: author || undefined,
      isbn: isbn || undefined,
      cover_url: coverUrl || undefined,
      summary: googleBook.description,
      genre: genre || undefined,
      page_count: googleBook.pageCount,
      published_year: publishedYear,
      publisher: googleBook.publisher,
      language: googleBook.language,
      rating: googleBook.averageRating,
    };
  }
}

export default GoogleBooksService;
