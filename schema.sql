-- Таблица вакансий
CREATE TABLE IF NOT EXISTS vacancies (
  id BIGSERIAL PRIMARY KEY,
  hh_id TEXT UNIQUE NOT NULL,              -- ID вакансии на hh.ru
  title TEXT NOT NULL,                      -- Название
  company TEXT NOT NULL DEFAULT '',         -- Компания
  salary_from NUMERIC,                      -- Зарплата от
  salary_to NUMERIC,                        -- Зарплата до
  currency TEXT,                            -- Валюта (RUR, USD, BYN, EUR)
  gross BOOLEAN DEFAULT FALSE,              -- До вычета налогов
  location TEXT DEFAULT '',                 -- Город / регион
  experience TEXT,                          -- Опыт (between1And3, noExperience, etc.)
  remote BOOLEAN DEFAULT FALSE,             -- Удалёнка
  url TEXT NOT NULL,                        -- Ссылка на вакансию
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),  -- Когда впервые появилась
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),   -- Когда последний раз видели
  is_active BOOLEAN DEFAULT TRUE            -- Активна (если пропала — FALSE)
);

-- Индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_vacancies_location ON vacancies (location);
CREATE INDEX IF NOT EXISTS idx_vacancies_experience ON vacancies (experience);
CREATE INDEX IF NOT EXISTS idx_vacancies_remote ON vacancies (remote);
CREATE INDEX IF NOT EXISTS idx_vacancies_first_seen ON vacancies (first_seen_at);
CREATE INDEX IF NOT EXISTS idx_vacancies_hh_id ON vacancies (hh_id);
