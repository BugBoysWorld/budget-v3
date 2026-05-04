import { useState, useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { ChevronDown } from 'lucide-react'

export function Combobox({ value, onChange, options = [], placeholder = 'Select…', className = '', required }) {
  const [open, setOpen] = useState(false)
  const [inputValue, setInputValue] = useState('')
  const [activeIndex, setActiveIndex] = useState(-1)
  const containerRef = useRef(null)
  const listRef = useRef(null)

  const selectedLabel = options.find(o => String(o.value) === String(value))?.label ?? ''

  // Keep input display in sync when dropdown is closed
  useEffect(() => {
    if (!open) setInputValue(selectedLabel)
  }, [selectedLabel, open])

  const visibleOptions = open
    ? options.filter(o => o.label.toLowerCase().includes(inputValue.toLowerCase()))
    : []

  function handleFocus() {
    setInputValue('')
    setOpen(true)
    setActiveIndex(-1)
  }

  function handleInputChange(e) {
    const val = e.target.value
    setInputValue(val)
    setActiveIndex(-1)
    if (!open) setOpen(true)
    if (val === '') onChange('')
  }

  function handleSelect(option) {
    onChange(option.value)
    setInputValue(option.label)
    setOpen(false)
    setActiveIndex(-1)
  }

  function handleBlur() {
    setTimeout(() => {
      if (containerRef.current && containerRef.current.contains(document.activeElement)) return
      setOpen(false)
      setInputValue(selectedLabel)
    }, 100)
  }

  function handleKeyDown(e) {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        e.preventDefault()
        setInputValue('')
        setOpen(true)
        setActiveIndex(0)
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex(i => {
        const next = Math.min(i + 1, visibleOptions.length - 1)
        scrollOptionIntoView(next)
        return next
      })
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex(i => {
        const next = Math.max(i - 1, 0)
        scrollOptionIntoView(next)
        return next
      })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (activeIndex >= 0 && visibleOptions[activeIndex]) handleSelect(visibleOptions[activeIndex])
    } else if (e.key === 'Escape') {
      setOpen(false)
      setInputValue(selectedLabel)
    }
  }

  function scrollOptionIntoView(index) {
    if (!listRef.current) return
    const item = listRef.current.children[index]
    if (item) item.scrollIntoView({ block: 'nearest' })
  }

  return (
    <div ref={containerRef} className={cn('relative', className)} onBlur={handleBlur}>
      <div className="relative">
        <input
          type="text"
          value={inputValue}
          onFocus={handleFocus}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          required={required && !value}
          className="h-9 w-full rounded-md border border-input bg-background px-3 py-1 pr-8 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      </div>
      {open && (
        <ul
          ref={listRef}
          className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-popover shadow-md text-sm"
        >
          {visibleOptions.length === 0 ? (
            <li className="px-3 py-2 text-muted-foreground">No results</li>
          ) : (
            visibleOptions.map((option, i) => (
              <li
                key={option.value}
                onMouseDown={() => handleSelect(option)}
                className={cn(
                  'cursor-pointer px-3 py-2 hover:bg-accent hover:text-accent-foreground',
                  i === activeIndex && 'bg-accent text-accent-foreground',
                  String(option.value) === String(value) && 'font-medium'
                )}
              >
                {option.label}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}
