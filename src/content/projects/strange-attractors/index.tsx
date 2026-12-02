'use client'

import { useCallback, useState } from 'react'
import { CanvasHost, type SketchFactory } from '@/shared/ui/CanvasHost/CanvasHost'
import { createSketch } from './sketch'
import styles from './index.module.css'

export default function Project() {
  const [name, setName] = useState('Lorenz Attractor')

  const create = useCallback<SketchFactory>((canvas, host) => {
    return createSketch(canvas, host, setName)
  }, [])

  return (
    <div className={styles.root}>
      <CanvasHost
        create={create}
        label="Странный аттрактор: облако точек, вращающееся в трёхмерном пространстве"
        instructions="Клавиши влево и вправо или A и D переключают аттрактор. Левая кнопка мыши или палец вращают сцену, правая или средняя кнопка мыши перемещает, колесо и щипок двумя пальцами меняют масштаб, двойной щелчок сбрасывает вид. На сенсорных экранах касание левой или правой половины переключает аттрактор. Изображение декоративно и текстом не дублируется."
      />
      <div className={styles.label} aria-live="polite">
        <p className={styles.title}>{name}</p>
        <p className={styles.hint} lang="en">
          <span className={styles.hintPointer}>
            ← → / A D — switch · drag — rotate · RMB — pan · wheel — zoom
          </span>
          <span className={styles.hintTouch}>
            tap sides — switch · drag — rotate · pinch — zoom
          </span>
        </p>
      </div>
    </div>
  )
}
