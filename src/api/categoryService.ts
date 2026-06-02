import api from './axiosConfig';
import type { Category } from '../types';

// ============================================================
// Category API Service — Hierarchical category tree
// Endpoints: /api/categories/*
// Tree is built client-side from a flat list with parentId
// ============================================================

/**
 * Converts a flat array of categories (with parentId) into a
 * recursive tree structure. Root nodes have no parentId.
 */
export function buildCategoryTree(flat: Category[]): Category[] {
  if (!Array.isArray(flat)) return [];
  // If the input array elements already have children, flatten them first
  const allNodes: Category[] = [];
  const collect = (nodes: Category[]) => {
    nodes.forEach(node => {
      allNodes.push(node);
      if (node.children && node.children.length > 0) {
        collect(node.children);
      }
    });
  };
  collect(flat);

  const map = new Map<string, Category>();
  const roots: Category[] = [];

  // First pass: index all nodes
  allNodes.forEach((cat) => {
    map.set(cat.id, { ...cat, children: [] });
  });

  // Second pass: attach children to parents
  allNodes.forEach((cat) => {
    const node = map.get(cat.id);
    if (node) {
      if (cat.parentId && map.has(cat.parentId)) {
        map.get(cat.parentId)!.children!.push(node);
      } else {
        roots.push(node);
      }
    }
  });

  return roots;
}

const categoryService = {
  /**
   * Fetch all categories as a flat list.
   * Use buildCategoryTree() to convert to hierarchical structure.
   */
  getAll: () => {
    return api.get<Category[]>('/categories');
  },

  /**
   * Get a single category by ID.
   */
  getById: (id: string) => {
    return api.get<Category>(`/categories/${id}`);
  },

  /**
   * Create a new category.
   * parentId is optional — omit for root categories.
   */
  create: (data: { name: string; slug: string; parentId?: string }) => {
    return api.post<Category>('/categories', data);
  },

  /**
   * Update an existing category.
   * Validates parentId on the backend to prevent circular references.
   */
  update: (id: string, data: Partial<{ name: string; slug: string; parentId: string | null }>) => {
    return api.put<Category>(`/categories/${id}`, data);
  },

  /**
   * Delete a category. Backend should reject if it has children.
   */
  remove: (id: string) => {
    return api.delete(`/categories/${id}`);
  },
};

export default categoryService;
