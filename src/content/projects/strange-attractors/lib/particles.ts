import type { Particle, Vec3 } from '../definitions'

/**
 * Сдвигает частицу к визуальному центру аттрактора. Для Modified Lu-Chen
 * вместе с позицией переносим буфер задержки, иначе `delayedZ` останется
 * в старой системе координат.
 */
export function translateParticle(particle: Particle, center: Vec3): void {
  particle.x += center.x
  particle.y += center.y
  particle.z += center.z

  if (particle.delayedZ !== undefined) particle.delayedZ += center.z
  if (particle.zHistory) {
    particle.zHistory = particle.zHistory.map((value) => value + center.z)
  }
}
