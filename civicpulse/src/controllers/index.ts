// ─── Enums ──────────────────────────────────────────────────────────────────

export enum ComplaintStatus {
  PENDING = 'PENDING',
  AI_PROCESSING = 'AI_PROCESSING',
  DUPLICATE = 'DUPLICATE',
  OPEN = 'OPEN',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
  REJECTED = 'REJECTED',
}

export enum ComplaintCategory {
  ROADS = 'ROADS',
  WATER = 'WATER',
  ELECTRICITY = 'ELECTRICITY',
  SANITATION = 'SANITATION',
  BUS_SERVICE = 'BUS_SERVICE',
  WOMEN_SAFETY = 'WOMEN_SAFETY',
  STREET_LIGHT = 'STREET_LIGHT',
  PUBLIC_FACILITY = 'PUBLIC_FACILITY',
  OTHER = 'OTHER',
}

export enum Department {
  PWD = 'PWD',           // Public Works Department — roads, bridges
  GCC = 'GCC',           // Greater Chennai Corporation — sanitation, civic
  TANGEDCO = 'TANGEDCO', // Tamil Nadu power — electricity, streetlights
  TWAD = 'TWAD',         // Tamil Nadu Water & Drainage Board
  MTC = 'MTC',           // Metropolitan Transport Corp — bus services
  POLICE = 'POLICE',     // Tamil Nadu Police — safety
  CMDA = 'CMDA',         // Chennai Metropolitan Dev Authority
  OTHER = 'OTHER',
}

export enum Priority {
  CRITICAL = 'CRITICAL',
  HIGH = 'HIGH',
  MEDIUM = 'MEDIUM',
  LOW = 'LOW',
}

export enum UserRole {
  CITIZEN = 'CITIZEN',
  OFFICER = 'OFFICER',
  ADMIN = 'ADMIN',
}

// ─── API Response shape ──────────────────────────────────────────────────────

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  meta?: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginationQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// ─── Location ────────────────────────────────────────────────────────────────

export interface Location {
  lat: number;
  lng: number;
  address?: string;
  landmark?: string;
  ward?: string;
  taluk: string;
  district: string;
  pincode?: string;
}

// ─── Complaint ───────────────────────────────────────────────────────────────

export interface ComplaintCreate {
  title: string;
  description: string;
  category?: ComplaintCategory;
  location: Location;
  images?: string[];
  isAnonymous?: boolean;
}

export interface ComplaintFilters extends PaginationQuery {
  category?: ComplaintCategory;
  status?: ComplaintStatus;
  department?: Department;
  priority?: Priority;
  taluk?: string;
  ward?: string;
  district?: string;
  dateFrom?: string;
  dateTo?: string;
}

// ─── AI Pipeline ─────────────────────────────────────────────────────────────

export interface AIClassificationResult {
  category: ComplaintCategory;
  confidence: number;
  department: Department;
  imageQuality: 'clear' | 'blurry' | 'irrelevant';
  detectedIssues: string[];
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  parentComplaintId?: string;
  similarity?: number;
  mergedCount?: number;
}

export interface PriorityScoreResult {
  score: number;         // 0–100
  priority: Priority;
  factors: {
    voteWeight: number;
    safetyRisk: number;
    affectedPopulation: number;
    daysOpen: number;
    locationSensitivity: number;
  };
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export interface JwtPayload {
  userId: string;
  role: UserRole;
  mobile: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

// ─── Express augmentation ────────────────────────────────────────────────────

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      requestId?: string;
    }
  }
}