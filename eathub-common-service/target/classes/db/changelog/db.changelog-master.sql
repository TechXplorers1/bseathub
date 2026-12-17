--liquibase formatted sql

-- changeset eathub:1.0.0 logicalFilePath:db/changelog/db.changelog-master.sql validCheckSum:ANY
-- Create Users & Access Control
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(255),
    phone VARCHAR(20),
    avatar_url VARCHAR(1000),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS roles (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS user_roles (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    role_id VARCHAR(36) NOT NULL,
    assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles(id)
);

CREATE TABLE IF NOT EXISTS admins (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    privileges TEXT,
    CONSTRAINT fk_admins_user FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Onboarding
CREATE TABLE IF NOT EXISTS pending_registrations (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL,
    provider_type VARCHAR(50),
    contact_info VARCHAR(255),
    request_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50),
    reviewed_by VARCHAR(36),
    CONSTRAINT fk_pending_reg_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_pending_reg_admin FOREIGN KEY (reviewed_by) REFERENCES users(id)
);

-- Provider: Restaurant
CREATE TABLE IF NOT EXISTS restaurants (
    id VARCHAR(36) PRIMARY KEY,
    owner_id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL UNIQUE,
    cuisine VARCHAR(255),
    rating FLOAT DEFAULT 0,
    reviews_count INT DEFAULT 0,
    avg_delivery_time INT,
    base_delivery_fee FLOAT,
    is_open BOOLEAN DEFAULT TRUE,
    operational_status VARCHAR(50),
    CONSTRAINT fk_restaurants_owner FOREIGN KEY (owner_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS restaurant_addresses (
    id VARCHAR(36) PRIMARY KEY,
    restaurant_id VARCHAR(36) NOT NULL UNIQUE,
    address_line1 VARCHAR(255),
    address_line2 VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    latitude FLOAT,
    longitude FLOAT,
    CONSTRAINT fk_res_address_restaurant FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
);

CREATE TABLE IF NOT EXISTS restaurant_legal_profiles (
    id VARCHAR(36) PRIMARY KEY,
    restaurant_id VARCHAR(36) NOT NULL UNIQUE,
    legal_business_name VARCHAR(255),
    gst_number VARCHAR(50),
    pan_number VARCHAR(50),
    fssai_license_number VARCHAR(100),
    fssai_expiry_date DATE,
    business_type VARCHAR(100),
    registered_address TEXT,
    bank_account_holder_name VARCHAR(255),
    bank_account_number VARCHAR(100),
    bank_ifsc VARCHAR(50),
    bank_name VARCHAR(255),
    payment_gateway VARCHAR(100),
    gateway_merchant_id VARCHAR(100),
    payout_schedule VARCHAR(50),
    kyc_status VARCHAR(50),
    verified_at TIMESTAMP,
    CONSTRAINT fk_legal_profile_restaurant FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
);

-- Provider: Home Food
CREATE TABLE IF NOT EXISTS home_food_providers (
    id VARCHAR(36) PRIMARY KEY,
    owner_id VARCHAR(36) NOT NULL,
    brand_name VARCHAR(255),
    description TEXT,
    food_type VARCHAR(100),
    rating FLOAT DEFAULT 0,
    reviews_count INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    CONSTRAINT fk_home_food_owner FOREIGN KEY (owner_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS home_food_addresses (
    id VARCHAR(36) PRIMARY KEY,
    home_food_id VARCHAR(36) NOT NULL UNIQUE,
    address_line1 VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    postal_code VARCHAR(20),
    CONSTRAINT fk_home_address_provider FOREIGN KEY (home_food_id) REFERENCES home_food_providers(id)
);

CREATE TABLE IF NOT EXISTS home_food_compliance (
    id VARCHAR(36) PRIMARY KEY,
    home_food_id VARCHAR(36) NOT NULL UNIQUE,
    id_proof_type VARCHAR(50),
    id_proof_number VARCHAR(100),
    hygiene_verified BOOLEAN DEFAULT FALSE,
    verified_at TIMESTAMP,
    CONSTRAINT fk_compliance_provider FOREIGN KEY (home_food_id) REFERENCES home_food_providers(id)
);

-- Provider: Chef
CREATE TABLE IF NOT EXISTS chefs (
    id VARCHAR(36) PRIMARY KEY,
    owner_id VARCHAR(36) NOT NULL,
    name VARCHAR(255),
    bio TEXT,
    experience VARCHAR(255),
    rating FLOAT DEFAULT 0,
    reviews_count INT DEFAULT 0,
    avatar_url VARCHAR(1000),
    CONSTRAINT fk_chefs_owner FOREIGN KEY (owner_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS chef_services (
    id VARCHAR(36) PRIMARY KEY,
    chef_id VARCHAR(36) NOT NULL,
    name VARCHAR(255),
    description TEXT,
    base_price FLOAT,
    status VARCHAR(50),
    CONSTRAINT fk_chef_service_chef FOREIGN KEY (chef_id) REFERENCES chefs(id)
);

-- Unified Menu System
CREATE TABLE IF NOT EXISTS menu_categories (
    id VARCHAR(36) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    restaurant_id VARCHAR(36),
    home_food_id VARCHAR(36),
    CONSTRAINT fk_menu_cat_restaurant FOREIGN KEY (restaurant_id) REFERENCES restaurants(id),
    CONSTRAINT fk_menu_cat_home_food FOREIGN KEY (home_food_id) REFERENCES home_food_providers(id)
);

CREATE TABLE IF NOT EXISTS menu_items (
    id VARCHAR(36) PRIMARY KEY,
    category_id VARCHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    price FLOAT NOT NULL,
    image_id VARCHAR(255),
    is_special BOOLEAN DEFAULT TRUE,
    status VARCHAR(50),
    restaurant_id VARCHAR(36),
    home_food_id VARCHAR(36),
    chef_id VARCHAR(36),
    CONSTRAINT fk_menu_item_category FOREIGN KEY (category_id) REFERENCES menu_categories(id),
    CONSTRAINT fk_menu_item_restaurant FOREIGN KEY (restaurant_id) REFERENCES restaurants(id),
    CONSTRAINT fk_menu_item_home_food FOREIGN KEY (home_food_id) REFERENCES home_food_providers(id),
    CONSTRAINT fk_menu_item_chef FOREIGN KEY (chef_id) REFERENCES chefs(id)
);

-- Orders and Reviews
CREATE TABLE IF NOT EXISTS order_status (
    id VARCHAR(36) PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    description VARCHAR(255),
    is_terminal BOOLEAN DEFAULT FALSE,
    sequence INT
);

CREATE TABLE IF NOT EXISTS orders (
    id VARCHAR(36) PRIMARY KEY,
    customer_id VARCHAR(36) NOT NULL,
    source_type VARCHAR(50),
    restaurant_id VARCHAR(36),
    home_food_provider_id VARCHAR(36),
    current_status_id VARCHAR(36) NOT NULL,
    order_placed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expected_delivery_at TIMESTAMP,
    delivery_address TEXT,
    subtotal_amount FLOAT,
    tax_amount FLOAT,
    delivery_fee FLOAT,
    platform_fee FLOAT,
    discount_amount FLOAT,
    total_amount FLOAT,
    payment_method VARCHAR(50),
    payment_status VARCHAR(50),
    order_notes TEXT,
    CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES users(id),
    CONSTRAINT fk_orders_status FOREIGN KEY (current_status_id) REFERENCES order_status(id)
);

CREATE TABLE IF NOT EXISTS order_status_history (
    id VARCHAR(36) PRIMARY KEY,
    order_id VARCHAR(36) NOT NULL,
    status_id VARCHAR(36) NOT NULL,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    changed_by VARCHAR(255),
    reason TEXT,
    CONSTRAINT fk_osh_order FOREIGN KEY (order_id) REFERENCES orders(id),
    CONSTRAINT fk_osh_status FOREIGN KEY (status_id) REFERENCES order_status(id)
);

CREATE TABLE IF NOT EXISTS order_items (
    id VARCHAR(36) PRIMARY KEY,
    order_id VARCHAR(36) NOT NULL,
    item_name VARCHAR(255),
    item_type VARCHAR(50),
    item_ref_id VARCHAR(36),
    quantity INT,
    unit_price FLOAT,
    total_price FLOAT,
    CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id)
);

CREATE TABLE IF NOT EXISTS chef_bookings (
    id VARCHAR(36) PRIMARY KEY,
    customer_id VARCHAR(36) NOT NULL,
    chef_id VARCHAR(36) NOT NULL,
    service_id VARCHAR(36) NOT NULL,
    event_date TIMESTAMP,
    guests INT,
    total_amount FLOAT,
    status VARCHAR(50),
    CONSTRAINT fk_chef_booking_customer FOREIGN KEY (customer_id) REFERENCES users(id),
    CONSTRAINT fk_chef_booking_chef FOREIGN KEY (chef_id) REFERENCES chefs(id),
    CONSTRAINT fk_chef_booking_service FOREIGN KEY (service_id) REFERENCES chef_services(id)
);

CREATE TABLE IF NOT EXISTS reviews (
    id VARCHAR(36) PRIMARY KEY,
    customer_id VARCHAR(36) NOT NULL,
    target_id VARCHAR(36) NOT NULL,
    target_type VARCHAR(50),
    rating FLOAT,
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reviews_customer FOREIGN KEY (customer_id) REFERENCES users(id)
);

-- changeset eathub:1.0.1
-- Add password support for internal authentication
ALTER TABLE users ADD COLUMN IF NOT EXISTS password VARCHAR(255);

-- changeset eathub:1.0.2
-- Fix image truncation error by changing image_id to TEXT
ALTER TABLE menu_items ALTER COLUMN image_id TYPE TEXT;

-- changeset eathub:1.0.3
-- Add category column to chef_services for categorization
ALTER TABLE chef_services ADD COLUMN IF NOT EXISTS category VARCHAR(100);

-- changeset eathub:1.0.4 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Flatten core fields only: description + images as TEXT
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS image_id TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS cover_image_id TEXT;
ALTER TABLE restaurants ALTER COLUMN description TYPE TEXT;
ALTER TABLE restaurants ALTER COLUMN image_id TYPE TEXT;
ALTER TABLE restaurants ALTER COLUMN cover_image_id TYPE TEXT;

-- changeset eathub:1.0.5
-- Add join columns for @OneToOne relationships
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS address_id VARCHAR(36);
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS legal_profile_id VARCHAR(36);

-- changeset eathub:1.0.6
-- Add working_hours to restaurants
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS working_hours TEXT;

-- changeset eathub:1.0.7
-- Add restaurant_type to restaurants
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS restaurant_type VARCHAR(255);

-- changeset eathub:1.0.8
-- Ensure operational_status exists to store OPEN/CLOSED state
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS operational_status VARCHAR(50) DEFAULT 'OPEN';

-- changeset eathub:1.0.9 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Expand Home Food Provider schema
ALTER TABLE home_food_providers ADD COLUMN IF NOT EXISTS cover_image_id TEXT;
ALTER TABLE home_food_providers ADD COLUMN IF NOT EXISTS working_hours TEXT;
ALTER TABLE home_food_providers ADD COLUMN IF NOT EXISTS operational_status VARCHAR(50) DEFAULT 'OPEN';
ALTER TABLE home_food_providers ADD COLUMN IF NOT EXISTS address_id VARCHAR(36);
ALTER TABLE home_food_providers ADD COLUMN IF NOT EXISTS legal_profile_id VARCHAR(36);
ALTER TABLE home_food_addresses ADD COLUMN IF NOT EXISTS address_line2 VARCHAR(255);
ALTER TABLE home_food_addresses ADD COLUMN IF NOT EXISTS country VARCHAR(100) DEFAULT 'India';

CREATE TABLE IF NOT EXISTS home_food_legal_profiles (
    id VARCHAR(36) PRIMARY KEY,
    home_food_id VARCHAR(36) NOT NULL UNIQUE,
    legal_business_name VARCHAR(255),
    gst_number VARCHAR(50),
    pan_number VARCHAR(50),
    fssai_license_number VARCHAR(100),
    business_type VARCHAR(100),
    bank_account_holder_name VARCHAR(255),
    bank_account_number VARCHAR(100),
    bank_ifsc VARCHAR(50),
    bank_name VARCHAR(255),
    CONSTRAINT fk_legal_profile_home_food FOREIGN KEY (home_food_id) REFERENCES home_food_providers(id)
);

-- changeset eathub:1.1.0 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Expand Chef schema
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS specialties TEXT;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS working_hours TEXT;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS experience VARCHAR(100);
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS address_id VARCHAR(36);
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS legal_profile_id VARCHAR(36);

CREATE TABLE IF NOT EXISTS chef_addresses (
    id VARCHAR(36) PRIMARY KEY,
    chef_id VARCHAR(36) NOT NULL UNIQUE,
    address_line1 VARCHAR(255),
    address_line2 VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'India',
    postal_code VARCHAR(20),
    CONSTRAINT fk_chef_address_chef FOREIGN KEY (chef_id) REFERENCES chefs(id)
);

CREATE TABLE IF NOT EXISTS chef_legal_profiles (
    id VARCHAR(36) PRIMARY KEY,
    chef_id VARCHAR(36) NOT NULL UNIQUE,
    legal_business_name VARCHAR(255),
    gst_number VARCHAR(50),
    pan_number VARCHAR(50),
    fssai_license_number VARCHAR(100),
    bank_account_holder_name VARCHAR(255),
    bank_account_number VARCHAR(100),
    bank_ifsc VARCHAR(50),
    bank_name VARCHAR(255),
    CONSTRAINT fk_legal_profile_chef FOREIGN KEY (chef_id) REFERENCES chefs(id)
);

-- changeset eathub:1.1.2
-- Add missing columns to chefs and chef_services
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS experience VARCHAR(100);
ALTER TABLE chef_services ADD COLUMN IF NOT EXISTS base_price VARCHAR(50);

-- changeset eathub:1.1.3
-- Explicitly change avatar_url to TEXT for Postgres to support large Base64 data
ALTER TABLE chefs ALTER COLUMN avatar_url TYPE TEXT;

-- changeset eathub:1.1.4
-- Remove redundant columns for clean schema
ALTER TABLE chefs DROP COLUMN IF EXISTS specialties;
ALTER TABLE chef_legal_profiles DROP COLUMN IF EXISTS bankifsc;

-- changeset eathub:1.1.5
-- Add document storage columns to chef_legal_profiles
ALTER TABLE chef_legal_profiles ADD COLUMN IF NOT EXISTS pan_document_url TEXT;
ALTER TABLE chef_legal_profiles ADD COLUMN IF NOT EXISTS gst_document_url TEXT;
ALTER TABLE chef_legal_profiles ADD COLUMN IF NOT EXISTS fssai_document_url TEXT;
ALTER TABLE chef_legal_profiles ADD COLUMN IF NOT EXISTS culinary_diploma_url TEXT;

-- changeset eathub:1.1.6 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Cleanup unused document and legal columns
ALTER TABLE chef_legal_profiles DROP COLUMN IF EXISTS pan_document_url;
ALTER TABLE chef_legal_profiles DROP COLUMN IF EXISTS gst_document_url;
ALTER TABLE chef_legal_profiles DROP COLUMN IF EXISTS fssai_document_url;
ALTER TABLE chef_legal_profiles DROP COLUMN IF EXISTS fssai_license_number;
ALTER TABLE chef_legal_profiles DROP COLUMN IF EXISTS bankifsc;
ALTER TABLE chef_legal_profiles ADD COLUMN IF NOT EXISTS food_safety_cert_url TEXT;

-- changeset eathub:1.1.7 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Create users_profile table for user-specific profile and address details
CREATE TABLE IF NOT EXISTS users_profile (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL UNIQUE,
    first_name VARCHAR(255),
    last_name VARCHAR(255),
    house_number VARCHAR(255),
    street VARCHAR(255),
    area VARCHAR(255),
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'India',
    CONSTRAINT fk_users_profile_user FOREIGN KEY (user_id) REFERENCES users(id)
);

-- changeset eathub:1.1.8
-- Fix profile save 500 error by changing users avatar_url to TEXT
ALTER TABLE users ALTER COLUMN avatar_url TYPE TEXT;

-- changeset eathub:1.1.9 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Add menu and signature dish support to chef_services
ALTER TABLE chef_services ADD COLUMN IF NOT EXISTS item_type VARCHAR(50);
ALTER TABLE chef_services ADD COLUMN IF NOT EXISTS is_signature BOOLEAN DEFAULT FALSE;
ALTER TABLE chef_services ADD COLUMN IF NOT EXISTS is_negotiable BOOLEAN DEFAULT FALSE;
ALTER TABLE chef_services ADD COLUMN IF NOT EXISTS image_id TEXT;

-- Move non-numeric base_price values to is_negotiable flag and set price to 0
-- This prevents the cast failure: "We will negotiate with the client 1 to 1"
UPDATE chef_services 
SET is_negotiable = TRUE, base_price = '0' 
WHERE base_price IS NOT NULL AND base_price::text !~ '^([0-9]+[.]?[0-9]*|[.][0-9]+)$';

-- Convert base_price to FLOAT for numeric operations
ALTER TABLE chef_services ALTER COLUMN base_price TYPE FLOAT USING base_price::double precision;
-- changeset eathub:1.2.0 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Add cover_image_id to chefs table
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS cover_image_id TEXT;

-- changeset eathub:1.3.0 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Add missing columns for partner registration
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS business_model TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS delivery_radius DOUBLE PRECISION DEFAULT 5.0;

ALTER TABLE chefs ADD COLUMN IF NOT EXISTS base_price DOUBLE PRECISION;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS work_type TEXT;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS social_links TEXT;

ALTER TABLE chef_legal_profiles ADD COLUMN IF NOT EXISTS id_proof_type TEXT;
ALTER TABLE chef_legal_profiles ADD COLUMN IF NOT EXISTS id_proof_number TEXT;

ALTER TABLE home_food_providers ADD COLUMN IF NOT EXISTS delivery_availability TEXT;
ALTER TABLE home_food_providers ADD COLUMN IF NOT EXISTS specialty_dishes TEXT;

ALTER TABLE home_food_legal_profiles ADD COLUMN IF NOT EXISTS id_proof_type TEXT;
ALTER TABLE home_food_legal_profiles ADD COLUMN IF NOT EXISTS id_proof_number TEXT;
ALTER TABLE home_food_legal_profiles ADD COLUMN IF NOT EXISTS hygiene_verified BOOLEAN DEFAULT FALSE;

-- changeset eathub:1.4.1 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Add OTP table for email verification
CREATE TABLE IF NOT EXISTS otps (
    id VARCHAR(36) PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    otp_code VARCHAR(10) NOT NULL,
    expiry_time TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
-- changeset eathub:1.5.0 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Add FSSAI document storage to restaurant legal profiles
ALTER TABLE restaurant_legal_profiles ADD COLUMN IF NOT EXISTS fssai_document_url TEXT;

-- changeset eathub:1.6.0 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Expand Home Food and Chef profiles with requested fields
ALTER TABLE home_food_providers ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE home_food_providers ADD COLUMN IF NOT EXISTS contact_number TEXT;
ALTER TABLE home_food_providers ADD COLUMN IF NOT EXISTS cuisines TEXT;

ALTER TABLE home_food_legal_profiles ADD COLUMN IF NOT EXISTS id_proof_url TEXT;

ALTER TABLE chefs ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS contact_number TEXT;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS cuisines TEXT;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS delivery_availability TEXT;

ALTER TABLE chef_legal_profiles ADD COLUMN IF NOT EXISTS id_proof_url TEXT;

-- changeset eathub:1.6.1 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Add country_code to Home Food and Chef for internationalization
ALTER TABLE home_food_providers ADD COLUMN IF NOT EXISTS country_code TEXT;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS country_code TEXT;

-- changeset eathub:1.6.2 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Expand Chef profile with starting price, work type, and social links
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS base_price DOUBLE PRECISION;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS work_type TEXT;
ALTER TABLE chefs ADD COLUMN IF NOT EXISTS social_links TEXT;

-- changeset eathub:1.7.0 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Add order_id reference to reviews table so a review is tied to a specific order
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS order_id VARCHAR(36);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS order_source_type VARCHAR(50);

-- Index for fast lookup of reviews by provider
CREATE INDEX IF NOT EXISTS idx_reviews_target ON reviews(target_id, target_type);

-- Index for fast lookup of all reviews by a customer
CREATE INDEX IF NOT EXISTS idx_reviews_customer ON reviews(customer_id);

-- changeset eathub:1.8.0 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Drop order_status foreign key to allow flexible string statuses
ALTER TABLE orders DROP CONSTRAINT IF EXISTS fk_orders_status;
ALTER TABLE order_status_history DROP CONSTRAINT IF EXISTS fk_osh_status;

-- changeset eathub:1.9.0 validCheckSum:ANY logicalFilePath:db/changelog/db.changelog-master.sql
-- Order table: ensure current_status_id is a plain VARCHAR (not FK) and add performance indexes
ALTER TABLE orders ALTER COLUMN current_status_id TYPE VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_restaurant_id ON orders(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_orders_home_food_provider_id ON orders(home_food_provider_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(current_status_id);
CREATE INDEX IF NOT EXISTS idx_orders_placed_at ON orders(order_placed_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
 
  -- changeset eathub:2.1.0
  -- Make chef_bookings.service_id nullable for general inquiries
  ALTER TABLE chef_bookings ALTER COLUMN service_id DROP NOT NULL;

  -- changeset eathub:2.2.0
  -- Add status_reason to chef_bookings for rejection messages
  ALTER TABLE chef_bookings ADD COLUMN IF NOT EXISTS status_reason TEXT;
  ALTER TABLE chef_bookings ADD COLUMN IF NOT EXISTS event_address TEXT;
  ALTER TABLE chef_bookings ADD COLUMN IF NOT EXISTS notes TEXT;
  ALTER TABLE chef_bookings ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
  ALTER TABLE chef_bookings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
  ALTER TABLE chef_bookings ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'Unpaid';

  -- changeset eathub:2.3.0
  -- Create favorites table for users to save items and providers
  CREATE TABLE IF NOT EXISTS favorites (
      id VARCHAR(36) PRIMARY KEY,
      user_id VARCHAR(36) NOT NULL,
      target_id VARCHAR(36) NOT NULL,
      target_type VARCHAR(50) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_favorites_user FOREIGN KEY (user_id) REFERENCES users(id),
      UNIQUE(user_id, target_id, target_type)
  );

  CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);

-- changeset eathub:2.4.0
-- Create dedicated offers table
CREATE TABLE IF NOT EXISTS offers (
    id VARCHAR(36) PRIMARY KEY,
    menu_item_id VARCHAR(36) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    type VARCHAR(50),
    value DOUBLE PRECISION,
    description TEXT,
    start_date DATE,
    end_date DATE,
    start_time TIME,
    end_time TIME,
    meta_data TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_offers_menu_item FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_offers_menu_item ON offers(menu_item_id);

-- changeset eathub:2.5.0
-- Add event_time to chef_bookings
ALTER TABLE chef_bookings ADD COLUMN IF NOT EXISTS event_time VARCHAR(255);

-- changeset eathub:2.6.0
-- Create support_tickets table for partner issue emails to admin
CREATE TABLE IF NOT EXISTS support_tickets (
    id VARCHAR(36) PRIMARY KEY,
    partner_type VARCHAR(50),
    partner_id VARCHAR(255),
    partner_name VARCHAR(255),
    sender_name VARCHAR(255),
    sender_email VARCHAR(255) NOT NULL,
    sender_phone VARCHAR(100),
    category VARCHAR(100) NOT NULL,
    priority VARCHAR(50) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    order_reference VARCHAR(255),
    admin_email VARCHAR(255),
    status VARCHAR(50) DEFAULT 'OPEN',
    email_sent BOOLEAN DEFAULT FALSE,
    email_error TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_partner ON support_tickets(partner_id);
CREATE INDEX IF NOT EXISTS idx_support_tickets_sender_email ON support_tickets(sender_email);

-- changeset eathub:2.7.0
-- Add missing foreign-key & lookup indexes and drop legacy empty compliance table
CREATE INDEX IF NOT EXISTS idx_menu_categories_restaurant ON menu_categories(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_menu_categories_home_food ON menu_categories(home_food_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items(category_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant ON menu_items(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_home_food ON menu_items(home_food_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_restaurants_owner ON restaurants(owner_id);
CREATE INDEX IF NOT EXISTS idx_home_food_providers_owner ON home_food_providers(owner_id);
CREATE INDEX IF NOT EXISTS idx_chefs_owner ON chefs(owner_id);
CREATE INDEX IF NOT EXISTS idx_chef_services_chef ON chef_services(chef_id);
CREATE INDEX IF NOT EXISTS idx_chef_bookings_chef ON chef_bookings(chef_id);
CREATE INDEX IF NOT EXISTS idx_chef_bookings_customer ON chef_bookings(customer_id);
DROP TABLE IF EXISTS home_food_compliance;
