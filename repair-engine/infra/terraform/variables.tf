variable "docker_host" {
  type        = string
  description = "Docker endpoint. Local socket by default. Use ssh:// or tcp:// (with TLS) for a remote host."
  default     = "unix:///var/run/docker.sock"
}

variable "project" {
  type        = string
  description = "Project name used as the prefix for every resource."
  default     = "repair-engine"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,30}$", var.project))
    error_message = "project must be 3-31 characters: lowercase letters, digits and hyphens, starting with a letter."
  }
}

variable "environment" {
  type        = string
  description = "Deployment environment."
  default     = "dev"

  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "environment must be one of: dev, staging, prod."
  }
}

variable "create_redis" {
  type        = bool
  description = "Create a Redis cache shared by the repair replicas. The engine falls back to its in-process cache when false."
  default     = false
}

variable "redis_image" {
  type        = string
  description = "Pinned Redis image (tag plus digest recommended)."
  default     = "redis:7.4.2-alpine"
}

variable "backup_retention_days" {
  type        = number
  description = "Informational. Retention is enforced by REPAIR_BACKUP_KEEP inside the engine."
  default     = 7

  validation {
    condition     = var.backup_retention_days >= 1 && var.backup_retention_days <= 365
    error_message = "backup_retention_days must be between 1 and 365."
  }
}
