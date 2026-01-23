/**
 * StickerNest v2 - Lightweight Faker
 * Seeded random data generation without external dependencies
 *
 * Note: For more comprehensive faker needs, consider installing @faker-js/faker
 * This provides basic functionality for common test data scenarios
 */

// ============================================
// Seeded Random Generator
// ============================================

class SeededRandom {
  private seed: number;

  constructor(seed: number = Date.now()) {
    this.seed = seed;
  }

  setSeed(seed: number): void {
    this.seed = seed;
  }

  next(): number {
    // Linear congruential generator
    this.seed = (this.seed * 1664525 + 1013904223) % 4294967296;
    return this.seed / 4294967296;
  }

  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  float(min: number, max: number, decimals: number = 2): number {
    const value = this.next() * (max - min) + min;
    return Number(value.toFixed(decimals));
  }

  boolean(probability: number = 0.5): boolean {
    return this.next() < probability;
  }

  pick<T>(array: T[]): T {
    return array[this.int(0, array.length - 1)];
  }

  shuffle<T>(array: T[]): T[] {
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  sample<T>(array: T[], count: number): T[] {
    return this.shuffle(array).slice(0, count);
  }
}

const random = new SeededRandom();

// ============================================
// Data Pools
// ============================================

const FIRST_NAMES = [
  'Emma', 'Liam', 'Olivia', 'Noah', 'Ava', 'Oliver', 'Isabella', 'Elijah',
  'Sophia', 'Lucas', 'Mia', 'Mason', 'Charlotte', 'Logan', 'Amelia', 'Alexander',
  'Harper', 'Ethan', 'Evelyn', 'Jacob', 'Luna', 'Michael', 'Camila', 'Daniel',
  'Aria', 'Henry', 'Scarlett', 'Sebastian', 'Sofia', 'Jack', 'Riley', 'Aiden',
];

const LAST_NAMES = [
  'Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis',
  'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson',
  'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee', 'Perez', 'Thompson',
  'White', 'Harris', 'Sanchez', 'Clark', 'Ramirez', 'Lewis', 'Robinson', 'Walker',
];

const DOMAINS = ['gmail.com', 'yahoo.com', 'outlook.com', 'proton.me', 'icloud.com'];

const ADJECTIVES = [
  'creative', 'awesome', 'stellar', 'cosmic', 'vibrant', 'dynamic', 'elegant',
  'brilliant', 'radiant', 'serene', 'bold', 'sleek', 'cozy', 'dreamy', 'epic',
];

const NOUNS = [
  'canvas', 'studio', 'space', 'garden', 'workshop', 'gallery', 'corner',
  'haven', 'nest', 'realm', 'domain', 'world', 'hub', 'zone', 'lab',
];

const COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8',
  '#F7DC6F', '#BB8FCE', '#85C1E9', '#F8B500', '#00CED1', '#FF69B4', '#32CD32',
];

const IMAGE_URLS = [
  'https://picsum.photos/seed/1/400/300',
  'https://picsum.photos/seed/2/400/300',
  'https://picsum.photos/seed/3/400/300',
  'https://picsum.photos/seed/4/400/300',
  'https://picsum.photos/seed/5/400/300',
];

const LOREM_WORDS = [
  'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit',
  'sed', 'do', 'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore',
  'magna', 'aliqua', 'enim', 'ad', 'minim', 'veniam', 'quis', 'nostrud',
];

const TIMEZONES = [
  'America/New_York', 'America/Los_Angeles', 'America/Chicago', 'Europe/London',
  'Europe/Paris', 'Europe/Berlin', 'Asia/Tokyo', 'Asia/Shanghai', 'Australia/Sydney',
];

const CITIES = [
  'New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Philadelphia',
  'San Antonio', 'San Diego', 'Dallas', 'San Jose', 'London', 'Paris', 'Tokyo',
];

const BROWSERS = ['chromium', 'firefox', 'webkit'] as const;

const SELECTORS = [
  '[data-testid="submit-btn"]',
  '[data-testid="input-field"]',
  '#main-content',
  '.sidebar-item',
  'button.primary',
  'input[type="text"]',
  '[aria-label="Close"]',
  '.widget-container',
  '#canvas-area',
  '[role="dialog"]',
];

const ERROR_MESSAGES = [
  'Element not found: timeout exceeded',
  'Expected element to be visible but was hidden',
  'Text content did not match expected value',
  'Network request failed: ECONNREFUSED',
  'Assertion failed: expected true but got false',
  'Element is detached from DOM',
  'Navigation timeout exceeded',
  'Click intercepted by overlay element',
];

// ============================================
// Faker API
// ============================================

export const faker = {
  // Seed management
  seed: (value: number) => random.setSeed(value),

  // String generators
  string: {
    uuid: () => {
      const hex = () => random.int(0, 15).toString(16);
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = random.int(0, 15);
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });
    },
    alphanumeric: (length: number = 10) => {
      const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
      return Array.from({ length }, () => random.pick(chars.split(''))).join('');
    },
    slug: () => {
      const adj = random.pick(ADJECTIVES);
      const noun = random.pick(NOUNS);
      const num = random.int(1, 999);
      return `${adj}-${noun}-${num}`;
    },
  },

  // Person generators
  person: {
    firstName: () => random.pick(FIRST_NAMES),
    lastName: () => random.pick(LAST_NAMES),
    fullName: () => `${random.pick(FIRST_NAMES)} ${random.pick(LAST_NAMES)}`,
    username: () => {
      const first = random.pick(FIRST_NAMES).toLowerCase();
      const num = random.int(1, 999);
      return `${first}${num}`;
    },
  },

  // Internet generators
  internet: {
    email: (firstName?: string, lastName?: string) => {
      const f = (firstName || random.pick(FIRST_NAMES)).toLowerCase();
      const l = (lastName || random.pick(LAST_NAMES)).toLowerCase();
      const domain = random.pick(DOMAINS);
      const separator = random.pick(['.', '_', '']);
      const num = random.boolean(0.5) ? random.int(1, 99) : '';
      return `${f}${separator}${l}${num}@${domain}`;
    },
    url: () => `https://${random.pick(['app', 'www', 'api'])}.example.com/${faker.string.slug()}`,
    avatar: () => `https://api.dicebear.com/7.x/avataaars/svg?seed=${faker.string.alphanumeric(8)}`,
    imageUrl: (width: number = 400, height: number = 300) =>
      `https://picsum.photos/seed/${faker.string.alphanumeric(6)}/${width}/${height}`,
  },

  // Number generators
  number: {
    int: (min: number = 0, max: number = 100) => random.int(min, max),
    float: (min: number = 0, max: number = 1, decimals: number = 2) =>
      random.float(min, max, decimals),
  },

  // Boolean generator
  boolean: (probability: number = 0.5) => random.boolean(probability),

  // Date generators
  date: {
    recent: (days: number = 7) => {
      const now = Date.now();
      const past = now - random.int(0, days * 24 * 60 * 60 * 1000);
      return new Date(past).toISOString();
    },
    past: (years: number = 1) => {
      const now = Date.now();
      const past = now - random.int(0, years * 365 * 24 * 60 * 60 * 1000);
      return new Date(past).toISOString();
    },
    future: (years: number = 1) => {
      const now = Date.now();
      const future = now + random.int(0, years * 365 * 24 * 60 * 60 * 1000);
      return new Date(future).toISOString();
    },
    between: (start: Date, end: Date) => {
      const startMs = start.getTime();
      const endMs = end.getTime();
      return new Date(random.int(startMs, endMs)).toISOString();
    },
  },

  // Lorem text generators
  lorem: {
    word: () => random.pick(LOREM_WORDS),
    words: (count: number = 3) =>
      Array.from({ length: count }, () => random.pick(LOREM_WORDS)).join(' '),
    sentence: (wordCount: number = 8) => {
      const words = faker.lorem.words(wordCount);
      return words.charAt(0).toUpperCase() + words.slice(1) + '.';
    },
    sentences: (count: number = 3) =>
      Array.from({ length: count }, () => faker.lorem.sentence()).join(' '),
    paragraph: (sentenceCount: number = 4) => faker.lorem.sentences(sentenceCount),
  },

  // Color generators
  color: {
    hex: () => random.pick(COLORS),
    rgb: () => {
      const r = random.int(0, 255);
      const g = random.int(0, 255);
      const b = random.int(0, 255);
      return `rgb(${r}, ${g}, ${b})`;
    },
    rgba: (alpha: number = 1) => {
      const r = random.int(0, 255);
      const g = random.int(0, 255);
      const b = random.int(0, 255);
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    },
  },

  // Location generators
  location: {
    city: () => random.pick(CITIES),
    timezone: () => random.pick(TIMEZONES),
    coordinates: () => ({
      lat: random.float(-90, 90, 6),
      lng: random.float(-180, 180, 6),
    }),
  },

  // Test-specific generators
  test: {
    selector: () => random.pick(SELECTORS),
    errorMessage: () => random.pick(ERROR_MESSAGES),
    browser: () => random.pick([...BROWSERS]),
    viewport: () => ({
      width: random.pick([1280, 1366, 1440, 1920]),
      height: random.pick([720, 768, 900, 1080]),
    }),
    duration: (min: number = 100, max: number = 5000) => random.int(min, max),
  },

  // Helper functions
  helpers: {
    pick: <T>(array: T[]): T => random.pick(array),
    shuffle: <T>(array: T[]): T[] => random.shuffle(array),
    sample: <T>(array: T[], count: number): T[] => random.sample(array, count),
    maybe: <T>(value: T, probability: number = 0.5): T | null =>
      random.boolean(probability) ? value : null,
    oneOf: <T>(...values: T[]): T => random.pick(values),
  },
};

export default faker;
