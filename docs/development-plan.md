# План разработки

Проект разрабатывается поэтапно; следующий этап начинается только после проверки текущего.

| № | Этап | Статус |
|---|---|---|
| 1 | Environment & Project Setup | в работе |
| 2 | Backend & Frontend Architecture | — |
| 3 | Database Architecture | — |
| 4 | Authentication | — |
| 5 | Roles & Permissions | — |
| 6 | Animals & Categories | — |
| 7 | Listings | — |
| 8 | Search & Filters | — |
| 9 | Media Management | — |
| 10 | Adoption | — |
| 11 | Services | — |
| 12 | Booking | — |
| 13 | Google Maps | — |
| 14 | Lost & Found | — |
| 15 | QR Pet Passport | — |
| 16 | Medical Records | — |
| 17 | Reviews & Favorites | — |
| 18 | Notifications | — |
| 19 | Admin Panel | — |
| 20 | Marketplace | — |
| 21 | PWA & UI | — |
| 22 | Testing & Security | — |
| 23 | Production Deployment | — |

## Решения, принятые на этапе 1

- **СУБД:** MariaDB 10.11 (уже установлена на сервере) вместо MySQL 8. Драйвер Laravel — `mariadb`. Возможности, специфичные только для MySQL 8, не используем, чтобы сохранить переносимость.
- **Node.js:** 24 LTS через nvm; актуальный инструментарий Vue не поддерживает Node 20.
- **Laravel:** 12 — последняя версия, совместимая с PHP 8.2.
