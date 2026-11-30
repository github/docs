output "network_name" {
  description = "Docker network the repair containers and router join."
  value       = docker_network.edge.name
}

output "data_volume" {
  description = "Volume mounted at /data (experience memory, reports)."
  value       = docker_volume.data.name
}

output "backup_volume" {
  description = "Volume for checksummed backup archives."
  value       = docker_volume.backups.name
}

output "redis_url" {
  description = "REDIS_URL for the engine when the cache is enabled. Empty otherwise."
  value       = var.create_redis ? "redis://${docker_container.redis[0].name}:6379/0" : ""
}
