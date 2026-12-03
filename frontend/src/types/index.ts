export interface User {
  id: number;
  name: string;
  phone: string;
  email: string;
  role: 'customer' | 'admin';
  is_verified: boolean;
  is_active: boolean;
  whatsapp_opt_in: boolean;
  created_at: string;
}

export interface Subcategory {
  id: number;
  name: string;
  slug: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  icon: string;
  is_featured?: boolean;
  seo_title?: string;
  seo_description?: string;
  subcategories: Subcategory[];
  services?: ServiceItem[];
}

export interface FormField {
  id: number;
  field_key: string;
  label: string;
  field_type:
    | 'text'
    | 'number'
    | 'date'
    | 'time'
    | 'dropdown'
    | 'multi_select'
    | 'checkbox'
    | 'radio'
    | 'address'
    | 'textarea'
    | 'file'
    | 'image'
    | 'email'
    | 'phone';
  placeholder: string;
  options: string[];
  is_required: boolean;
  sort_order: number;
}

export interface ServicePackage {
  id: number;
  service_id: number;
  name: string;
  slug: string;
  description: string;
  destination_or_scope: string;
  duration_label: string;
  days_count: number;
  nights_count: number;
  price_paise: number;
  advance_percentage: number;
  max_group_size: number;
  is_customizable: boolean;
  is_demo_price: boolean;
  images: string[];
  is_featured: boolean;
  items: { id: number; item_type: string; title: string; detail: string }[];
}

export interface ServiceItem {
  id: number;
  category_id: number;
  subcategory_id: number | null;
  name: string;
  slug: string;
  description: string;
  images: string[];
  pricing_model: string;
  payment_policy: string;
  workflow_type: string;
  base_price_paise: number;
  starting_price_paise: number;
  inspection_fee_paise: number;
  advance_percentage: number;
  is_demo_price: boolean;
  duration_minutes: number;
  service_area_note: string;
  terms_and_conditions: string;
  cancellation_policy: string;
  is_active: boolean;
  is_featured: boolean;
  seo_title: string;
  seo_description: string;
  form_fields?: FormField[];
  packages?: ServicePackage[];
}

export interface Booking {
  id: number;
  reference_code: string;
  customer_id: number;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  category_id: number;
  service_id: number;
  package_id: number | null;
  booking_mode: string;
  title: string;
  service_snapshot: Record<string, unknown>;
  contact_info: Record<string, unknown>;
  billing_info: Record<string, unknown>;
  service_address: Record<string, unknown>;
  preferred_date: string;
  preferred_time_slot: string;
  special_instructions: string;
  shipment_or_pnr_ref: string;
  tracking_note: string;
  delivery_link: string;
  quoted_amount_paise: number;
  tax_paise: number;
  discount_paise: number;
  advance_amount_paise: number;
  paid_amount_paise: number;
  remaining_amount_paise: number;
  booking_status: string;
  quotation_status: string;
  payment_status: string;
  fulfillment_status: string;
  agency_accepted: boolean;
  customer_accepted: boolean;
  cancellation_reason: string;
  rejection_reason: string;
  form_responses: Record<string, unknown>;
  attachments: { id: number; kind: string; filename: string; content_type: string; size_bytes: number }[];
  assignments: { id: number; worker_name: string | null; worker_phone: string | null; vendor_name: string | null; status: string; notes: string }[];
  created_at: string;
  updated_at: string;
}

export interface Quotation {
  id: number;
  quotation_number: string;
  version: number;
  subtotal_paise: number;
  discount_paise: number;
  tax_paise: number;
  total_paise: number;
  advance_paise: number;
  remaining_paise: number;
  terms: string;
  notes: string;
  agency_accepted: boolean;
  customer_accepted: boolean;
  status: string;
  items: { id: number; description: string; quantity: number; unit_price_paise: number; line_total_paise: number }[];
  created_at: string;
}
