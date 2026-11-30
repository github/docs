# Shared infrastructure for the repair engine on one Docker host.
# The application containers are owned by docker-compose and deploy/blue-green.sh, so Terraform and the
# release flow never manage the same container. Terraform owns the network, the volumes and the cache.

locals {
  name_prefix = "${var.project}-${var.environment}"
  labels = {
    project     = var.project
    environment = var.environment
    managed_by  = "terraform"
  }
}

resource "docker_network" "edge" {
  name     = "${local.name_prefix}-edge"
  driver   = "bridge"
  internal = false

  dynamic "labels" {
    for_each = local.labels
    content {
      label = labels.key
      value = labels.value
    }
  }
}

resource "docker_volume" "data" {
  name = "${local.name_prefix}-data"

  dynamic "labels" {
    for_each = local.labels
    content {
      label = labels.key
      value = labels.value
    }
  }
}

resource "docker_volume" "backups" {
  name = "${local.name_prefix}-backups"

  dynamic "labels" {
    for_each = local.labels
    content {
      label = labels.key
      value = labels.value
    }
  }
}

resource "docker_volume" "redis" {
  count = var.create_redis ? 1 : 0
  name  = "${local.name_prefix}-redis"

  dynamic "labels" {
    for_each = local.labels
    content {
      label = labels.key
      value = labels.value
    }
  }
}

resource "docker_image" "redis" {
  count        = var.create_redis ? 1 : 0
  name         = var.redis_image
  keep_locally = true
}

resource "docker_container" "redis" {
  count         = var.create_redis ? 1 : 0
  name          = "${local.name_prefix}-redis"
  image         = docker_image.redis[0].image_id
  restart       = "unless-stopped"
  read_only     = true
  command       = ["redis-server", "--appendonly", "yes", "--maxmemory", "128mb", "--maxmemory-policy", "allkeys-lru", "--protected-mode", "yes"]
  security_opts = ["no-new-privileges:true"]
  tmpfs = {
    "/tmp" = "size=16m,mode=1777"
  }

  capabilities {
    drop = ["ALL"]
  }

  volumes {
    volume_name    = docker_volume.redis[0].name
    container_path = "/data"
  }

  networks_advanced {
    name = docker_network.edge.id
  }

  healthcheck {
    test     = ["CMD", "redis-cli", "ping"]
    interval = "10s"
    timeout  = "3s"
    retries  = 5
  }

  dynamic "labels" {
    for_each = local.labels
    content {
      label = labels.key
      value = labels.value
    }
  }
}
