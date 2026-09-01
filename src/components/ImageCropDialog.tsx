import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { ZoomIn, ZoomOut, RotateCw, Move, Check, X, RefreshCw } from 'lucide-react'

interface ImageCropDialogProps {
  open: boolean
  imageSrc: string | null
  fileName?: string
  onClose: () => void
  onCropComplete: (croppedBlob: Blob, croppedUrl: string) => void
  aspectRatio?: number // default 1 (square)
  outputWidth?: number // default 512
  outputHeight?: number // default 512
}

export function ImageCropDialog({
  open,
  imageSrc,
  fileName = 'avatar.jpg',
  onClose,
  onCropComplete,
  aspectRatio = 1,
  outputWidth = 512,
  outputHeight = 512,
}: ImageCropDialogProps) {
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0) // 0, 90, 180, 270
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)

  // Reset state whenever a new image is loaded or modal opens
  useEffect(() => {
    if (open && imageSrc) {
      setZoom(1)
      setRotation(0)
      setPosition({ x: 0, y: 0 })
      setIsDragging(false)
    }
  }, [open, imageSrc])

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget
    setImageSize({ width: naturalWidth, height: naturalHeight })
    setPosition({ x: 0, y: 0 })
    setZoom(1)
  }

  // Mouse / Touch Drag handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(true)
    setDragStart({
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    })
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    })
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      setIsDragging(false)
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        // pointer capture release fallback
      }
    }
  }

  // Wheel zoom
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    const zoomStep = 0.08
    setZoom((prev) => {
      const newZoom = e.deltaY < 0 ? prev + zoomStep : prev - zoomStep
      return Math.min(Math.max(newZoom, 1), 3.5)
    })
  }

  const handleRotate = () => {
    setRotation((prev) => (prev + 90) % 360)
  }

  const handleReset = () => {
    setZoom(1)
    setRotation(0)
    setPosition({ x: 0, y: 0 })
  }

  // Generate cropped image on canvas
  const handleConfirmCrop = useCallback(async () => {
    if (!imageRef.current || !containerRef.current) return
    setIsProcessing(true)

    try {
      const canvas = document.createElement('canvas')
      canvas.width = outputWidth
      canvas.height = outputHeight
      const ctx = canvas.getContext('2d')

      if (!ctx) {
        throw new Error('Canvas context not available')
      }

      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'

      // Container crop area (the circular mask area in UI)
      const containerRect = containerRef.current.getBoundingClientRect()
      const cropSize = Math.min(containerRect.width, containerRect.height)
      const cropCenterX = containerRect.left + containerRect.width / 2
      const cropCenterY = containerRect.top + containerRect.height / 2

      const img = imageRef.current
      const imgRect = img.getBoundingClientRect()

      // Calculate scale from container pixels to output canvas
      const scaleToOutput = outputWidth / cropSize

      // Clear canvas
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, outputWidth, outputHeight)

      // Transform context to center of canvas
      ctx.save()
      ctx.translate(outputWidth / 2, outputHeight / 2)

      // Apply rotation
      ctx.rotate((rotation * Math.PI) / 180)

      // Relative shift from crop center to image display center in UI pixels
      const imgCenterX = imgRect.left + imgRect.width / 2
      const imgCenterY = imgRect.top + imgRect.height / 2

      // Unrotated delta
      const rad = (-rotation * Math.PI) / 180
      const dx = imgCenterX - cropCenterX
      const dy = imgCenterY - cropCenterY
      const rotatedDx = dx * Math.cos(rad) - dy * Math.sin(rad)
      const rotatedDy = dx * Math.sin(rad) + dy * Math.cos(rad)

      // Calculate the drawn dimensions of the image on the output canvas
      const isRotated90or270 = rotation % 180 !== 0
      const renderedImgW = (isRotated90or270 ? imgRect.height : imgRect.width) * scaleToOutput
      const renderedImgH = (isRotated90or270 ? imgRect.width : imgRect.height) * scaleToOutput

      ctx.drawImage(
        img,
        rotatedDx * scaleToOutput - renderedImgW / 2,
        rotatedDy * scaleToOutput - renderedImgH / 2,
        renderedImgW,
        renderedImgH,
      )

      ctx.restore()

      // Convert to blob
      canvas.toBlob(
        (blob) => {
          setIsProcessing(false)
          if (blob) {
            const url = URL.createObjectURL(blob)
            onCropComplete(blob, url)
            onClose()
          }
        },
        'image/jpeg',
        0.92,
      )
    } catch (err) {
      console.error('Error generating cropped image:', err)
      setIsProcessing(false)
    }
  }, [outputWidth, outputHeight, rotation, onCropComplete, onClose])

  if (!imageSrc) return null

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md p-6 max-h-[92vh] overflow-y-auto">
        <DialogHeader className="space-y-1">
          <DialogTitle className="text-xl font-bold font-serif text-gray-900">
            Ajustar Foto de Perfil
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Arraste a imagem para reposicionar e use o zoom para centralizar o rosto dentro do
            círculo.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">
          {/* Crop Area Container */}
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onWheel={handleWheel}
            className="relative w-64 h-64 sm:w-72 sm:h-72 rounded-full overflow-hidden bg-stone-900 border-4 border-primary/40 shadow-inner cursor-grab active:cursor-grabbing select-none touch-none flex items-center justify-center ring-4 ring-primary/10"
            title="Arraste para reposicionar ou use a roda do mouse para zoom"
          >
            {/* Guide Grid overlay inside circular mask */}
            <div className="absolute inset-0 z-10 pointer-events-none rounded-full border border-white/30 grid grid-cols-3 grid-rows-3">
              <div className="border-r border-b border-white/20" />
              <div className="border-r border-b border-white/20" />
              <div className="border-b border-white/20" />
              <div className="border-r border-b border-white/20" />
              <div className="border-r border-b border-white/20" />
              <div className="border-b border-white/20" />
              <div className="border-r border-white/20" />
              <div className="border-r border-white/20" />
              <div />
            </div>

            {/* Hint overlay on top */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 pointer-events-none bg-black/60 text-white text-[11px] font-medium px-2.5 py-0.5 rounded-full flex items-center gap-1 backdrop-blur-xs">
              <Move className="w-3 h-3" /> Arraste para enquadrar
            </div>

            {/* Transformable Image */}
            <img
              ref={imageRef}
              src={imageSrc}
              alt="Para recortar"
              onLoad={handleImageLoad}
              crossOrigin="anonymous"
              draggable={false}
              style={{
                transform: `translate(${position.x}px, ${position.y}px) rotate(${rotation}deg) scale(${zoom})`,
                transformOrigin: 'center center',
                transition: isDragging ? 'none' : 'transform 0.05s ease-out',
                maxWidth: '100%',
                maxHeight: '100%',
                minWidth: '100%',
                minHeight: '100%',
                objectFit: 'contain',
              }}
              className="pointer-events-none select-none user-select-none"
            />
          </div>

          {/* Controls: Zoom & Rotate */}
          <div className="w-full space-y-3 bg-stone-50 p-3 rounded-lg border border-stone-200/80">
            {/* Zoom Slider */}
            <div className="flex items-center gap-3">
              <ZoomOut className="w-4 h-4 text-muted-foreground shrink-0" />
              <Slider
                value={[zoom]}
                min={1}
                max={3}
                step={0.01}
                onValueChange={(val) => setZoom(val[0])}
                className="flex-1 cursor-pointer"
                aria-label="Zoom da imagem"
              />
              <ZoomIn className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="text-xs font-mono text-muted-foreground w-12 text-right">
                {Math.round(zoom * 100)}%
              </span>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center justify-between pt-1 text-xs">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRotate}
                className="h-8 text-xs text-stone-700 hover:text-stone-900"
              >
                <RotateCw className="w-3.5 h-3.5 mr-1.5" />
                Girar 90° ({rotation}°)
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleReset}
                className="h-8 text-xs text-stone-600 hover:text-stone-900"
              >
                <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                Centralizar
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-row items-center justify-end gap-2 pt-2 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isProcessing}
            className="flex-1 sm:flex-none"
          >
            <X className="w-4 h-4 mr-1.5" /> Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleConfirmCrop}
            disabled={isProcessing}
            className="flex-1 sm:flex-none bg-primary hover:bg-primary/90 text-white font-semibold"
          >
            <Check className="w-4 h-4 mr-1.5" />
            {isProcessing ? 'Processando...' : 'Aplicar Foto'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
