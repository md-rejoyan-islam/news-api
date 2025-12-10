-- Users table
CREATE TABLE IF NOT EXISTS users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  bio TEXT NULL,
  role ENUM('admin', 'editor', 'viewer') DEFAULT 'viewer',
  status ENUM('active', 'inactive', 'pending') DEFAULT 'active',
  is_active BOOLEAN DEFAULT TRUE,
  last_login TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  INDEX idx_users_email (email),
  INDEX idx_users_role (role),
  INDEX idx_users_deleted_at (deleted_at)
);

-- Categories table
CREATE TABLE IF NOT EXISTS categories (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  description TEXT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  is_active BOOLEAN DEFAULT TRUE,
  is_deleted BOOLEAN DEFAULT FALSE,
  parent_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_category_parent FOREIGN KEY (parent_id)
      REFERENCES categories(id) ON DELETE SET NULL
      ON UPDATE CASCADE,
  INDEX idx_categories_slug (slug),
  INDEX idx_categories_parent_id (parent_id),
  INDEX idx_categories_is_deleted (is_deleted)
);

-- News table
CREATE TABLE IF NOT EXISTS news (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  author_id INT NOT NULL,
  category_id INT NOT NULL,
  is_featured BOOLEAN DEFAULT FALSE,
  is_deleted BOOLEAN DEFAULT FALSE,
  published_at TIMESTAMP NULL,
  meta JSON NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_news_author FOREIGN KEY (author_id)
      REFERENCES users(id) ON DELETE RESTRICT
      ON UPDATE CASCADE,
  CONSTRAINT fk_news_category FOREIGN KEY (category_id)
      REFERENCES categories(id) ON DELETE RESTRICT
      ON UPDATE CASCADE,
  INDEX idx_news_slug (slug),
  INDEX idx_news_author_id (author_id),
  INDEX idx_news_category_id (category_id),
  INDEX idx_news_is_deleted (is_deleted),
  INDEX idx_news_published_at (published_at),
  INDEX idx_news_is_featured (is_featured)
);
