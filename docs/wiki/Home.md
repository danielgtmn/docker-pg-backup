# docker-pg-backup Wiki

[![Docker Image](https://img.shields.io/badge/docker-ready-blue.svg)](https://hub.docker.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Fastify](https://img.shields.io/badge/Fastify-000000?logo=fastify&logoColor=white)](https://fastify.dev/)

A modern REST API for PostgreSQL database backups to S3-compatible storage with API key authentication, built with TypeScript and Fastify.

## 🚀 Quick Start

Get up and running in minutes:

1. **Clone & Setup**: [[Setup|Get started with installation]]
2. **Configure Storage**: [[Backups|Set up cloud storage backends]]
3. **Make API Calls**: [[API|Learn the REST API endpoints]]
4. **Deploy**: [[CI-CD|Automate with CI/CD pipelines]]

## 📚 Documentation

### Getting Started

- [[Setup]] - Installation and basic configuration
- [[Configuration Guide]] - Complete environment variables reference
- [[API]] - Complete API reference with examples

### Storage & Backups

- [[Backups]] - Storage backends (S3, GCS, Azure, Local)
- [[Security Best Practices]] - Production security guidelines
- [[Monitoring]] - Health checks and observability

### Deployment & Operations

- [[Troubleshooting]] - Common issues and solutions
- [[Development]] - Contributing and local development

## 🏗️ Architecture Overview

```mermaid
graph TB
    A[Client] --> B[REST API]
    B --> C[Authentication]
    C --> D[Backup Service]
    D --> E[PostgreSQL]
    D --> F[Storage Backend]
    F --> G[(S3/GCS/Azure/Local)]

    style A fill:#e1f5fe
    style B fill:#fff3e0
    style C fill:#f3e5f5
    style D fill:#e8f5e8
    style E fill:#fff8e1
    style F fill:#fce4ec
```

## 🌟 Key Features

- **Multi-Cloud Storage**: AWS S3, Google Cloud Storage, Azure Blob Storage, and local filesystem
- **Type-Safe API**: Full TypeScript support with Zod validation
- **Production Ready**: Docker containerization with health checks
- **Auto-Documentation**: OpenAPI/Swagger UI at `/docs`
- **Secure Authentication**: API key-based access control
- **Backup Verification**: Automatic upload verification and compression

## 📞 Support

- 🐛 Found a bug? [Create an issue](https://github.com/danielgtmn/docker-pg-backup/issues)
- 💡 Have a feature request? [Start a discussion](https://github.com/danielgtmn/docker-pg-backup/discussions)
- 🤝 Want to contribute? See [[Development]]

---

_This wiki is automatically synced with the main repository. Last updated: {{ git_revision_date_localized }}_
