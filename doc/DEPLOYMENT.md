# NIROGI Haryana - Deployment Guide

## Prerequisites

- Java 8 (JDK 1.8)
- Node.js 18+ and npm (for Angular CLI)
- MySQL 8.0+
- Maven 3.6+

## Local Development

### Backend (Spring Boot)

1. **Configure database** in `application-dev.properties`:
   ```properties
   spring.datasource.url=jdbc:mysql://localhost:3306/nirogi?createDatabaseIfNotExist=true&allowPublicKeyRetrieval=true&useSSL=false&rewriteBatchedStatements=true
   spring.datasource.username=<your_user>
   spring.datasource.password=<your_password>
   ```

   Or use environment variables:
   ```bash
   export DB_URL=jdbc:mysql://localhost:3306/nirogi?createDatabaseIfNotExist=true
   export DB_USERNAME=root
   export DB_PASSWORD=secret
   ```

2. **Run the backend:**
   ```bash
   cd Nirogi2026
   mvn spring-boot:run
   ```

   The backend starts on `http://localhost:8080` by default.

### Frontend (Angular)

1. **Install dependencies:**
   ```bash
   cd Codex_nirogi_angular
   npm install
   ```

2. **Start the dev server:**
   ```bash
   ng serve
   ```

   The frontend starts on `http://localhost:4200` and proxies API requests to the backend.

## Build for Production

### Backend WAR

```bash
cd Nirogi2026
mvn clean package -Pprod
```

Output: `target/nirogi.war`

### Frontend

```bash
cd Codex_nirogi_angular
ng build --configuration production
```

Output: `dist/codex_nirogi_angular/` — copy contents to backend's `src/main/resources/static/` for single-WAR deployment, or serve via a reverse proxy.

## Production Deployment

### Environment Configuration

Set the active profile to `prod`:

```bash
java -jar nirogi.war --spring.profiles.active=prod
```

Or via environment variable:
```bash
export SPRING_PROFILES_ACTIVE=prod
```

### Required Environment Variables

| Variable                 | Description                              | Example                              |
|--------------------------|------------------------------------------|--------------------------------------|
| `DB_URL`                 | JDBC connection URL                      | `jdbc:mysql://db-host:3306/nirogi`   |
| `DB_USERNAME`            | Database username                        | `nirogi_app`                         |
| `DB_PASSWORD`            | Database password                        | (secret)                             |

### Production Properties

Override in `application-prod.properties` or via env vars:

```properties
# HTTPS cookie security
app.cookie.secure=true

# CORS origins (your production domain)
app.cors.allowed-origins=https://nirogi.haryana.gov.in

# Database
spring.jpa.hibernate.ddl-auto=validate
spring.jpa.show-sql=false
```

### CORS Configuration

The backend requires explicit origin allow-listing when credentials (cookies) are used. Configure `app.cors.allowed-origins` with your production domain(s):

```properties
app.cors.allowed-origins=https://nirogi.haryana.gov.in,https://admin.nirogi.haryana.gov.in
```

### Health Checks

The following actuator endpoints are exposed for load balancer probes:

- `GET /actuator/health` — application health status
- `GET /actuator/info` — application info
- `GET /actuator/metrics` — application metrics (authenticated only)

### Database Migration (Flyway)

Flyway is prepared but disabled by default. To adopt:

1. Enable Flyway:
   ```properties
   spring.flyway.enabled=true
   spring.flyway.baseline-on-migrate=true
   spring.flyway.baseline-version=1
   spring.jpa.hibernate.ddl-auto=validate
   ```

2. Place migration scripts in `src/main/resources/db/migration/`:
   - `V1__baseline.sql` — full schema dump from existing database
   - `V2__*.sql` — incremental migrations

### Connection Pool Tuning

Default HikariCP settings (single-node):

| Setting              | Default   | Recommendation           |
|----------------------|-----------|--------------------------|
| `maximum-pool-size`  | 20        | Scale with app instances  |
| `minimum-idle`       | 5         | Match steady-state load   |
| `connection-timeout` | 30000 ms  | Adjust for network latency|
| `idle-timeout`       | 600000 ms | 10 minutes               |
| `max-lifetime`       | 1700000 ms| ~28 minutes              |

## Profiles

| Profile | Use Case         | Key Differences                                    |
|---------|------------------|----------------------------------------------------|
| `dev`   | Development      | `ddl-auto=update`, verbose logging                 |
| `stg`   | Staging          | Mirrors production config with test data           |
| `prod`  | Production       | `ddl-auto=validate`, secure cookies, HTTPS         |
| `local` | Local developer  | Points to local MySQL, relaxed security            |
