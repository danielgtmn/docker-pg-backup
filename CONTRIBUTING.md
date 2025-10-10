# Contributing to `docker-pg-backup`

Thank you for considering contributing to this project! To help everyone collaborate effectively, please follow these guidelines.

## How to contribute

### Reporting Bugs
- Use the provided issue template.
- Describe the problem as thoroughly as possible (steps to reproduce, error output, expected behavior).

### Suggesting Features
- Explain the value and goal of the feature.
- Include relevant use cases or references if available.

### Pull Requests
- Fork the repo & create a new branch (`feature/xyz` or `fix/abc`).
- Write clear, descriptive commit messages.
- Run all tests and pre-commit hooks locally before opening a PR.
- Make sure your PR is rebased onto the latest `main`.
- Add a description outlining what and why you changed.
- Link related issues (e.g., `Fixes #42`).

### Code Style & Quality
- Follow the existing coding standards (e.g., formatting, naming).
- Use pre-commit hooks for formatting, linting, and test coverage.
- Write tests for new features and bug fixes.

## Community Guidelines

- Be respectful and supportive.
- No spam or advertising.
- Use issue and PR templates.

## Local Development & Testing

```bash
# Clone & setup
git clone https://github.com/danielgtmn/docker-pg-backup.git
cd docker-pg-backup

# Install pre-commit & run hooks
pip install pre-commit
pre-commit install
pre-commit run --all-files

# Run tests
pytest
```

## Questions?

- Ask questions by opening a `question` issue.
- Check the README and documentation before opening an issue.

---

Thank you for your contribution!
