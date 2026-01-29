/**
 * Book Collection Service
 * Handles CRUD operations for user book collections and library management
 */

import { supabaseClient } from './supabaseClient';

export interface Book {
  id: string;
  user_id: string;
  title: string;
  author?: string;
  isbn?: string;
  cover_url?: string;
  summary?: string;
  genre?: string;
  rating?: number;
  page_count?: number;
  published_year?: number;
  publisher?: string;
  language?: string;
  status?: 'want_to_read' | 'currently_reading' | 'completed' | 'dnf' | 'reference';
  started_at?: string;
  completed_at?: string;
  progress?: number;
  notes?: string;
  favorite?: boolean;
  owned?: boolean;
  metadata?: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
  // Enriched fields
  collection_count?: number;
  tag_count?: number;
  collection_names?: string[];
  tag_names?: string[];
}

export interface BookCollection {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  is_public?: boolean;
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
}

export interface BookTag {
  id: string;
  user_id: string;
  name: string;
  color?: string;
  created_at?: string;
}

export class BookCollectionService {
  // ============================================================================
  // Books CRUD
  // ============================================================================

  /**
   * Get all books for the current user
   */
  static async getBooks(): Promise<Book[]> {
    const { data, error } = await supabaseClient
      .from('user_books_enriched')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Get books by collection
   */
  static async getBooksByCollection(collectionId: string): Promise<Book[]> {
    const { data, error } = await supabaseClient
      .from('book_collection_items')
      .select(`
        book_id,
        user_books (*)
      `)
      .eq('collection_id', collectionId)
      .order('sort_order');

    if (error) throw error;
    return (data || []).map((item: any) => item.user_books);
  }

  /**
   * Get books by status
   */
  static async getBooksByStatus(status: string): Promise<Book[]> {
    const { data, error } = await supabaseClient
      .from('user_books')
      .select('*')
      .eq('status', status)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Get favorite books
   */
  static async getFavoriteBooks(): Promise<Book[]> {
    const { data, error } = await supabaseClient
      .from('user_books')
      .select('*')
      .eq('favorite', true)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Search books by title or author
   */
  static async searchBooks(query: string): Promise<Book[]> {
    const { data, error } = await supabaseClient
      .from('user_books')
      .select('*')
      .or(`title.ilike.%${query}%,author.ilike.%${query}%`)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  }

  /**
   * Get a single book by ID
   */
  static async getBook(id: string): Promise<Book | null> {
    const { data, error } = await supabaseClient
      .from('user_books')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      throw error;
    }
    return data;
  }

  /**
   * Create a new book
   */
  static async createBook(book: Partial<Book>): Promise<Book> {
    const { data, error } = await supabaseClient
      .from('user_books')
      .insert([book])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Update a book
   */
  static async updateBook(id: string, updates: Partial<Book>): Promise<Book> {
    const { data, error } = await supabaseClient
      .from('user_books')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Delete a book
   */
  static async deleteBook(id: string): Promise<void> {
    const { error } = await supabaseClient
      .from('user_books')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }

  /**
   * Update reading progress
   */
  static async updateProgress(id: string, progress: number): Promise<Book> {
    return this.updateBook(id, { progress });
  }

  /**
   * Toggle favorite status
   */
  static async toggleFavorite(id: string): Promise<Book> {
    const book = await this.getBook(id);
    if (!book) throw new Error('Book not found');

    return this.updateBook(id, { favorite: !book.favorite });
  }

  // ============================================================================
  // Collections CRUD
  // ============================================================================

  /**
   * Get all collections for the current user
   */
  static async getCollections(): Promise<BookCollection[]> {
    const { data, error } = await supabaseClient
      .from('book_collections')
      .select('*')
      .order('sort_order');

    if (error) throw error;
    return data || [];
  }

  /**
   * Create a new collection
   */
  static async createCollection(collection: Partial<BookCollection>): Promise<BookCollection> {
    const { data, error } = await supabaseClient
      .from('book_collections')
      .insert([collection])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Update a collection
   */
  static async updateCollection(id: string, updates: Partial<BookCollection>): Promise<BookCollection> {
    const { data, error } = await supabaseClient
      .from('book_collections')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Delete a collection
   */
  static async deleteCollection(id: string): Promise<void> {
    const { error } = await supabaseClient
      .from('book_collections')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }

  /**
   * Add book to collection
   */
  static async addBookToCollection(bookId: string, collectionId: string): Promise<void> {
    const { error } = await supabaseClient
      .from('book_collection_items')
      .insert([{ book_id: bookId, collection_id: collectionId }]);

    if (error) throw error;
  }

  /**
   * Remove book from collection
   */
  static async removeBookFromCollection(bookId: string, collectionId: string): Promise<void> {
    const { error } = await supabaseClient
      .from('book_collection_items')
      .delete()
      .eq('book_id', bookId)
      .eq('collection_id', collectionId);

    if (error) throw error;
  }

  // ============================================================================
  // Tags CRUD
  // ============================================================================

  /**
   * Get all tags for the current user
   */
  static async getTags(): Promise<BookTag[]> {
    const { data, error } = await supabaseClient
      .from('book_tags')
      .select('*')
      .order('name');

    if (error) throw error;
    return data || [];
  }

  /**
   * Create a new tag
   */
  static async createTag(tag: Partial<BookTag>): Promise<BookTag> {
    const { data, error } = await supabaseClient
      .from('book_tags')
      .insert([tag])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Delete a tag
   */
  static async deleteTag(id: string): Promise<void> {
    const { error } = await supabaseClient
      .from('book_tags')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }

  /**
   * Assign tag to book
   */
  static async assignTag(bookId: string, tagId: string): Promise<void> {
    const { error } = await supabaseClient
      .from('book_tag_assignments')
      .insert([{ book_id: bookId, tag_id: tagId }]);

    if (error) throw error;
  }

  /**
   * Remove tag from book
   */
  static async removeTag(bookId: string, tagId: string): Promise<void> {
    const { error } = await supabaseClient
      .from('book_tag_assignments')
      .delete()
      .eq('book_id', bookId)
      .eq('tag_id', tagId);

    if (error) throw error;
  }

  /**
   * Get tags for a specific book
   */
  static async getBookTags(bookId: string): Promise<BookTag[]> {
    const { data, error } = await supabaseClient
      .from('book_tag_assignments')
      .select(`
        tag_id,
        book_tags (*)
      `)
      .eq('book_id', bookId);

    if (error) throw error;
    return (data || []).map((item: any) => item.book_tags);
  }
}
