export interface JwtAuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
}

/** GET /api/users/me */
export interface CurrentUser {
  id: number;
  username: string;
  email: string;
  roles: string; // e.g. "ROLE_USER" or "ROLE_USER,ROLE_ADMIN"
}

export interface ProductSize {
  id?: number;
  size: string;
  stockQuantity: number;
}

/** Entity shape returned by getAllProducts (includes sizes + stock). */
export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  sizes?: ProductSize[];
}

/** DTO shape returned by /filter and inside the cart. */
export interface ProductDto {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  sizeType?: string; // in the cart: the size the user picked
}

/** Spring Data Page<T> */
export interface Page<T> {
  content: T[];
  totalPages: number;
  totalElements: number;
  number: number; // current page (0-based)
  size: number;
}

export interface CartItem {
  id: number;
  productId: number;
  product: ProductDto;
  quantity: number;
}

export interface Cart {
  user: { username: string; email: string };
  cartItems: CartItem[];
}
