import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ExpandedState,
  type SortingState,
} from "@tanstack/react-table"
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
} from "lucide-react"

import { cn } from "@/lib/utils"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { Spinner } from "@/components/ui/spinner"
import {
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export interface DataTableColumn<T = any> {
  title?: React.ReactNode
  dataIndex?: string | string[]
  key?: string
  width?: number | string
  align?: "left" | "center" | "right"
  fixed?: "left" | "right" | boolean
  className?: string
  ellipsis?: boolean | { showTitle?: boolean }
  sorter?: boolean | ((a: T, b: T) => number)
  defaultSortOrder?: "ascend" | "descend"
  render?: (value: any, record: T, index: number) => React.ReactNode
  children?: DataTableColumn<T>[]
  onCell?: (record: T, index?: number) => React.HTMLAttributes<HTMLTableCellElement>
}

export interface DataTablePaginationConfig {
  pageSize?: number
  current?: number
  size?: string
  pageSizeOptions?: (string | number)[]
  showSizeChanger?: boolean
  showTotal?: (total: number, range: [number, number]) => React.ReactNode
}

export interface DataTableProps<T = any> {
  dataSource?: T[]
  data?: T[]
  columns: DataTableColumn<T>[]
  rowKey?: string | ((record: T, index: number) => string)
  loading?: boolean
  pagination?: false | DataTablePaginationConfig
  bordered?: boolean
  size?: "small" | "middle" | "large"
  className?: string
  scroll?: { x?: number | string; y?: number | string }
  locale?: { emptyText?: React.ReactNode }
  onRow?: (record: T, index?: number) => React.HTMLAttributes<HTMLTableRowElement>
  rowClassName?: string | ((record: T, index: number) => string)
  expandable?: {
    expandedRowRender: (record: T) => React.ReactNode
    rowExpandable?: (record: T) => boolean
  }
  summary?: (pageData: readonly T[]) => React.ReactNode
}

interface ColumnPinInfo {
  side: "left" | "right"
  offset: number
  widthPx: number
  isEdge: boolean
}

const DataTablePinningContext = React.createContext<Map<number, ColumnPinInfo>>(new Map())

function parseWidthPx(width?: number | string, fallback = 120): number {
  if (typeof width === "number" && Number.isFinite(width) && width > 0) {
    return width
  }
  if (typeof width === "string") {
    const match = width.trim().match(/^(\d+(?:\.\d+)?)\s*px$/i)
    if (match) return Number(match[1])
  }
  return fallback
}

function getValueByDataIndex(record: any, dataIndex?: string | string[]) {
  if (!dataIndex) return undefined
  if (Array.isArray(dataIndex)) {
    return dataIndex.reduce((acc, key) => (acc != null ? acc[key] : undefined), record)
  }
  return record?.[dataIndex]
}

function toTanStackColumns<T>(
  cols: DataTableColumn<T>[],
  prefix = "col"
): ColumnDef<T, any>[] {
  return cols.map((col, idx) => {
    const colId = String(
      col.key ??
        (Array.isArray(col.dataIndex) ? col.dataIndex.join(".") : col.dataIndex) ??
        `${prefix}_${idx}`
    )

    if (col.children && col.children.length > 0) {
      return {
        id: colId,
        header: () => col.title ?? null,
        columns: toTanStackColumns(col.children, colId),
        meta: {
          align: col.align,
          width: col.width,
          className: col.className,
          fixed: col.fixed,
        },
      }
    }

    const sortingFn =
      typeof col.sorter === "function"
        ? (rowA: any, rowB: any) => (col.sorter as (a: T, b: T) => number)(rowA.original, rowB.original)
        : undefined

    return {
      id: colId,
      accessorFn: (row: T) => getValueByDataIndex(row, col.dataIndex),
      enableSorting: Boolean(col.sorter),
      sortingFn: sortingFn ?? "auto",
      header: () => col.title ?? null,
      cell: ({ row }) => {
        const val = getValueByDataIndex(row.original, col.dataIndex)
        if (col.render) {
          return col.render(val, row.original, row.index)
        }
        return val ?? null
      },
      meta: {
        align: col.align,
        width: col.width,
        className: col.className,
        fixed: col.fixed,
        onCell: col.onCell,
        ellipsis: col.ellipsis,
      },
    }
  })
}

function alignClass(align?: "left" | "center" | "right") {
  if (align === "center") return "text-center"
  if (align === "right") return "text-right"
  return "text-left"
}

function DataTableComponent<T = any>({
  dataSource,
  data,
  columns,
  rowKey,
  loading = false,
  pagination,
  bordered = false,
  size = "middle",
  className,
  scroll,
  locale,
  onRow,
  rowClassName,
  expandable,
  summary,
}: DataTableProps<T>) {
  const rows = React.useMemo(() => dataSource ?? data ?? [], [dataSource, data])
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [expanded, setExpanded] = React.useState<ExpandedState>({})

  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null)
  const topScrollRef = React.useRef<HTMLDivElement | null>(null)
  const syncingScrollRef = React.useRef<"main" | "top" | null>(null)
  const [scrollMetrics, setScrollMetrics] = React.useState({
    clientWidth: 0,
    scrollWidth: 0,
  })

  const isPaginated = pagination !== false
  const initialPageSize =
    pagination && typeof pagination === "object" && pagination.pageSize
      ? pagination.pageSize
      : 10

  const [paginationState, setPaginationState] = React.useState({
    pageIndex: 0,
    pageSize: initialPageSize,
  })

  React.useEffect(() => {
    setPaginationState((prev) => ({ ...prev, pageIndex: 0 }))
  }, [rows.length])

  const tanstackColumns = React.useMemo(() => {
    const base = toTanStackColumns(columns)
    if (!expandable) return base
    const expandCol: ColumnDef<T, any> = {
      id: "__expand__",
      header: () => null,
      enableSorting: false,
      meta: { width: 40, align: "center" },
      cell: ({ row }) => {
        const canExpand = expandable.rowExpandable
          ? expandable.rowExpandable(row.original)
          : true
        if (!canExpand) return null
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              row.toggleExpanded()
            }}
            aria-label={row.getIsExpanded() ? "Thu gọn" : "Mở rộng"}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <ChevronDown
              className={cn(
                "size-4 transition-transform duration-150",
                row.getIsExpanded() ? "rotate-0" : "-rotate-90"
              )}
            />
          </button>
        )
      },
    }
    return [expandCol, ...base]
  }, [columns, expandable])

  const table = useReactTable({
    data: rows,
    columns: tanstackColumns,
    state: {
      sorting,
      expanded,
      ...(isPaginated ? { pagination: paginationState } : {}),
    },
    getRowId: (originalRow: T, index: number) => {
      if (typeof rowKey === "function") return String(rowKey(originalRow, index))
      if (typeof rowKey === "string" && (originalRow as any)?.[rowKey] != null) {
        return String((originalRow as any)[rowKey])
      }
      return String(index)
    },
    onSortingChange: setSorting,
    onExpandedChange: setExpanded,
    ...(isPaginated ? { onPaginationChange: setPaginationState } : {}),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    ...(isPaginated ? { getPaginationRowModel: getPaginationRowModel() } : {}),
  })

  const leafColumns = table.getAllLeafColumns()
  const totalLeafCols = leafColumns.length

  // Đo kích thước khung cuộn để bật thanh cuộn ngang đồng bộ & điều chỉnh ghim cột trên màn hình nhỏ
  React.useEffect(() => {
    const el = scrollContainerRef.current
    if (!el) return

    const updateMetrics = () => {
      const nextClient = el.clientWidth
      const nextScroll = el.scrollWidth
      setScrollMetrics((prev) =>
        prev.clientWidth === nextClient && prev.scrollWidth === nextScroll
          ? prev
          : { clientWidth: nextClient, scrollWidth: nextScroll }
      )
    }

    updateMetrics()
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(updateMetrics)
    ro.observe(el)
    const tableEl = el.querySelector("table")
    if (tableEl) ro.observe(tableEl)
    return () => ro.disconnect()
  }, [totalLeafCols, rows.length, paginationState.pageIndex, scroll?.x])

  const hasHorizontalOverflow = scrollMetrics.scrollWidth > scrollMetrics.clientWidth + 2

  // Tính toán vị trí sticky (left / right) cho các cột khai báo fixed
  const { pinByColId, pinByIndex } = React.useMemo(() => {
    const byId = new Map<string, ColumnPinInfo>()
    const byIndex = new Map<number, ColumnPinInfo>()

    const leftCandidates: Array<{ id: string; index: number; widthPx: number }> = []
    const rightCandidates: Array<{ id: string; index: number; widthPx: number }> = []

    leafColumns.forEach((col, index) => {
      const meta = (col.columnDef.meta as any) || {}
      if (meta.fixed === "left" || meta.fixed === true) {
        leftCandidates.push({
          id: col.id,
          index,
          widthPx: parseWidthPx(meta.width, 120),
        })
      } else if (meta.fixed === "right") {
        rightCandidates.push({
          id: col.id,
          index,
          widthPx: parseWidthPx(meta.width, 120),
        })
      }
    })

    const leftTotal = leftCandidates.reduce((s, c) => s + c.widthPx, 0)
    const rightTotal = rightCandidates.reduce((s, c) => s + c.widthPx, 0)
    const cw = scrollMetrics.clientWidth

    // Bảo đảm luôn còn khoảng nhìn rộng cho các cột ở giữa trên màn hình hẹp
    const pinRightEnabled = cw === 0 || cw >= leftTotal + rightTotal + 260
    const pinLeftEnabled = cw === 0 || cw >= leftTotal + 160

    if (pinLeftEnabled && leftCandidates.length > 0) {
      let acc = 0
      leftCandidates.forEach((item, idx) => {
        const info: ColumnPinInfo = {
          side: "left",
          offset: acc,
          widthPx: item.widthPx,
          isEdge: idx === leftCandidates.length - 1,
        }
        byId.set(item.id, info)
        byIndex.set(item.index, info)
        acc += item.widthPx
      })
    }

    if (pinRightEnabled && rightCandidates.length > 0) {
      let acc = 0
      for (let idx = rightCandidates.length - 1; idx >= 0; idx--) {
        const item = rightCandidates[idx]
        const info: ColumnPinInfo = {
          side: "right",
          offset: acc,
          widthPx: item.widthPx,
          isEdge: idx === 0,
        }
        byId.set(item.id, info)
        byIndex.set(item.index, info)
        acc += item.widthPx
      }
    }

    return { pinByColId: byId, pinByIndex: byIndex }
  }, [leafColumns, scrollMetrics.clientWidth])

  const hasPinnedColumns = pinByColId.size > 0
  const useStickyLayout = hasPinnedColumns || Boolean(scroll?.y)

  const getHeaderPinInfo = (header: any): ColumnPinInfo | undefined => {
    const direct = pinByColId.get(header.column.id)
    if (direct) return direct
    const leaves = header.column.getLeafColumns?.() || []
    if (leaves.length === 0) return undefined
    const firstPin = pinByColId.get(leaves[0].id)
    if (!firstPin) return undefined
    const allSameSide = leaves.every(
      (leaf: any) => pinByColId.get(leaf.id)?.side === firstPin.side
    )
    if (!allSameSide) return undefined
    if (firstPin.side === "left") {
      const lastPin = pinByColId.get(leaves[leaves.length - 1].id)
      return {
        side: "left",
        offset: firstPin.offset,
        widthPx: leaves.reduce(
          (sum: number, leaf: any) => sum + (pinByColId.get(leaf.id)?.widthPx || 120),
          0
        ),
        isEdge: Boolean(lastPin?.isEdge),
      }
    }
    const lastPin = pinByColId.get(leaves[leaves.length - 1].id)!
    return {
      side: "right",
      offset: lastPin.offset,
      widthPx: leaves.reduce(
        (sum: number, leaf: any) => sum + (pinByColId.get(leaf.id)?.widthPx || 120),
        0
      ),
      isEdge: Boolean(firstPin.isEdge),
    }
  }

  const handleMainScroll = () => {
    const mainEl = scrollContainerRef.current
    const topEl = topScrollRef.current
    if (!mainEl || !topEl) return
    if (syncingScrollRef.current === "top") {
      syncingScrollRef.current = null
      return
    }
    syncingScrollRef.current = "main"
    topEl.scrollLeft = mainEl.scrollLeft
  }

  const handleTopScroll = () => {
    const mainEl = scrollContainerRef.current
    const topEl = topScrollRef.current
    if (!mainEl || !topEl) return
    if (syncingScrollRef.current === "main") {
      syncingScrollRef.current = null
      return
    }
    syncingScrollRef.current = "top"
    mainEl.scrollLeft = topEl.scrollLeft
  }

  const handleWheelScroll = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!hasHorizontalOverflow) return
    if (e.shiftKey && Math.abs(e.deltaY) > 0 && Math.abs(e.deltaX) === 0) {
      const mainEl = scrollContainerRef.current
      if (!mainEl) return
      mainEl.scrollLeft += e.deltaY
      e.preventDefault()
    }
  }

  const cellPadding =
    size === "small"
      ? "px-2.5 py-2 text-xs"
      : size === "large"
      ? "px-4 py-3.5 text-sm"
      : "px-3 py-2.5 text-xs"

  const headPadding =
    size === "small"
      ? "h-9 px-2.5 py-1.5 text-xs"
      : size === "large"
      ? "h-12 px-4 py-2.5 text-xs"
      : "h-10 px-3 py-2 text-xs"

  const visibleRows = table.getRowModel().rows
  const pageData = visibleRows.map((r) => r.original)

  const minWidthStyle =
    scroll?.x && scroll.x !== "max-content"
      ? { minWidth: typeof scroll.x === "number" ? `${scroll.x}px` : scroll.x }
      : scroll?.x === "max-content"
      ? { width: "max-content", minWidth: "100%" }
      : undefined

  const maxHeightStyle = scroll?.y
    ? { maxHeight: typeof scroll.y === "number" ? `${scroll.y}px` : scroll.y }
    : undefined

  return (
    <DataTablePinningContext.Provider value={pinByIndex}>
      <div data-slot="data-table" className={cn("relative w-full flex flex-col gap-2.5", className)}>
        {hasHorizontalOverflow && (
          <div
            ref={topScrollRef}
            onScroll={handleTopScroll}
            data-slot="data-table-top-scroll"
            aria-label="Thanh kéo ngang bảng dữ liệu"
            className="w-full overflow-x-auto overflow-y-hidden rounded-lg border border-border/70 bg-muted/40"
          >
            <div style={{ width: scrollMetrics.scrollWidth, height: 6 }} />
          </div>
        )}

        <div className="relative w-full">
          {loading && (
            <div className="absolute inset-0 z-40 flex items-center justify-center rounded-xl bg-card/75 backdrop-blur-[2px]">
              <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 shadow-md">
                <Spinner className="size-4 text-primary" />
                <span className="text-xs font-semibold text-muted-foreground">Đang tải dữ liệu...</span>
              </div>
            </div>
          )}

          <div
            ref={scrollContainerRef}
            onScroll={handleMainScroll}
            onWheel={handleWheelScroll}
            data-slot="data-table-scroll"
            className={cn(
              "relative w-full overflow-auto rounded-xl border border-border/90 bg-card shadow-[var(--uth-shadow-xs)]",
              loading && "min-h-[160px]"
            )}
            style={maxHeightStyle}
          >
            <table
            data-slot="table"
            style={minWidthStyle}
            className={cn(
              "w-full caption-bottom text-sm",
              useStickyLayout ? "border-separate border-spacing-0" : "border-collapse",
              bordered &&
                (useStickyLayout
                  ? "[&_th]:border-b [&_th]:border-r [&_th]:border-border/80 [&_td]:border-b [&_td]:border-r [&_td]:border-border/75"
                  : "[&_th]:border [&_td]:border")
            )}
          >
            <TableHeader className="sticky top-0 z-20 bg-slate-100 dark:bg-muted">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow
                  key={headerGroup.id}
                  className="hover:bg-transparent border-b border-border/90"
                >
                  {headerGroup.headers.map((header) => {
                    const meta = (header.column.columnDef.meta as any) || {}
                    const canSort = header.column.getCanSort()
                    const sorted = header.column.getIsSorted()
                    const pin = getHeaderPinInfo(header)

                    const headStyle: React.CSSProperties = {
                      ...(meta.width
                        ? {
                            width: meta.width,
                            minWidth: meta.width,
                            ...(pin ? { maxWidth: meta.width } : {}),
                          }
                        : {}),
                      ...(pin
                        ? {
                            position: "sticky",
                            [pin.side]: pin.offset,
                            zIndex: 30,
                          }
                        : {}),
                    }

                    return (
                      <TableHead
                        key={header.id}
                        colSpan={header.colSpan}
                        style={Object.keys(headStyle).length > 0 ? headStyle : undefined}
                        className={cn(
                          headPadding,
                          "bg-slate-100 dark:bg-muted text-[11px] font-bold uppercase tracking-[0.05em] text-muted-foreground",
                          alignClass(meta.align),
                          pin?.side === "left" &&
                            pin.isEdge &&
                            "shadow-[4px_0_8px_-4px_rgba(15,23,42,0.16)]",
                          pin?.side === "right" &&
                            pin.isEdge &&
                            "shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.16)]",
                          meta.className
                        )}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className={cn(
                              "inline-flex items-center gap-1 font-semibold hover:text-foreground transition-colors",
                              meta.align === "right" && "flex-row-reverse",
                              meta.align === "center" && "justify-center"
                            )}
                          >
                            <span>
                              {flexRender(header.column.columnDef.header, header.getContext())}
                            </span>
                            {sorted === "asc" ? (
                              <ArrowUp className="size-3.5 text-primary" />
                            ) : sorted === "desc" ? (
                              <ArrowDown className="size-3.5 text-primary" />
                            ) : (
                              <ArrowUpDown className="size-3.5 text-muted-foreground/60" />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </TableHead>
                    )
                  })}
                </TableRow>
              ))}
            </TableHeader>

            <TableBody>
              {visibleRows.length > 0 ? (
                visibleRows.map((row, rowIdx) => {
                  const extraRowProps = onRow ? onRow(row.original, rowIdx) : {}
                  const extraRowClass =
                    typeof rowClassName === "function"
                      ? rowClassName(row.original, rowIdx)
                      : rowClassName

                  return (
                    <React.Fragment key={row.id}>
                      <TableRow
                        {...extraRowProps}
                        className={cn("group", extraRowProps?.className, extraRowClass)}
                      >
                        {row.getVisibleCells().map((cell) => {
                          const meta = (cell.column.columnDef.meta as any) || {}
                          const cellProps = meta.onCell ? meta.onCell(row.original, rowIdx) : {}
                          const pin = pinByColId.get(cell.column.id)

                          const cellStyle: React.CSSProperties = {
                            ...(meta.width
                              ? {
                                  width: meta.width,
                                  minWidth: meta.width,
                                  ...(pin ? { maxWidth: meta.width } : {}),
                                }
                              : {}),
                            ...(pin
                              ? {
                                  position: "sticky",
                                  [pin.side]: pin.offset,
                                  zIndex: 10,
                                }
                              : {}),
                            ...cellProps?.style,
                          }

                          return (
                            <TableCell
                              key={cell.id}
                              {...cellProps}
                              style={Object.keys(cellStyle).length > 0 ? cellStyle : undefined}
                              className={cn(
                                cellPadding,
                                alignClass(meta.align),
                                pin &&
                                  "bg-card group-hover:bg-slate-50 dark:group-hover:bg-muted/80",
                                pin?.side === "left" &&
                                  pin.isEdge &&
                                  "shadow-[4px_0_8px_-4px_rgba(15,23,42,0.14)]",
                                pin?.side === "right" &&
                                  pin.isEdge &&
                                  "shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.14)]",
                                meta.className,
                                cellProps?.className
                              )}
                            >
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </TableCell>
                          )
                        })}
                      </TableRow>

                      {expandable && row.getIsExpanded() && (
                        <TableRow className="bg-muted/30 hover:bg-muted/30">
                          <TableCell colSpan={totalLeafCols} className="p-3">
                            {expandable.expandedRowRender(row.original)}
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  )
                })
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell
                    colSpan={Math.max(totalLeafCols, 1)}
                    className="h-24 text-center text-sm text-muted-foreground"
                  >
                    {locale?.emptyText ?? "Không có dữ liệu"}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>

            {summary && pageData.length > 0 && summary(pageData)}
          </table>
          </div>
        </div>

        {isPaginated && table.getPageCount() > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
            <div>
              {pagination && typeof pagination === "object" && pagination.showTotal ? (
                pagination.showTotal(rows.length, [
                  paginationState.pageIndex * paginationState.pageSize + 1,
                  Math.min((paginationState.pageIndex + 1) * paginationState.pageSize, rows.length),
                ])
              ) : (
                <span>
                  Hiển thị{" "}
                  <strong className="text-foreground">
                    {rows.length === 0
                      ? 0
                      : paginationState.pageIndex * paginationState.pageSize + 1}
                    –
                    {Math.min(
                      (paginationState.pageIndex + 1) * paginationState.pageSize,
                      rows.length
                    )}
                  </strong>{" "}
                  / <strong className="text-foreground">{rows.length}</strong> dòng
                </span>
              )}
            </div>

            <Pagination className="mx-0 w-auto justify-end">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    disabled={!table.getCanPreviousPage()}
                    onClick={(e) => {
                      e.preventDefault()
                      table.previousPage()
                    }}
                  />
                </PaginationItem>

                {(() => {
                  const totalPages = table.getPageCount()
                  const current = paginationState.pageIndex
                  const items: Array<number | "ellipsis-start" | "ellipsis-end"> = []

                  if (totalPages <= 5) {
                    for (let i = 0; i < totalPages; i++) items.push(i)
                  } else {
                    items.push(0)
                    if (current > 2) items.push("ellipsis-start")
                    const start = Math.max(1, current - 1)
                    const end = Math.min(totalPages - 2, current + 1)
                    for (let i = start; i <= end; i++) items.push(i)
                    if (current < totalPages - 3) items.push("ellipsis-end")
                    items.push(totalPages - 1)
                  }

                  return items.map((item) => {
                    if (item === "ellipsis-start" || item === "ellipsis-end") {
                      return (
                        <PaginationItem key={item}>
                          <PaginationEllipsis />
                        </PaginationItem>
                      )
                    }
                    return (
                      <PaginationItem key={item}>
                        <PaginationLink
                          href="#"
                          size="icon-sm"
                          isActive={item === current}
                          onClick={(e) => {
                            e.preventDefault()
                            table.setPageIndex(item)
                          }}
                        >
                          {item + 1}
                        </PaginationLink>
                      </PaginationItem>
                    )
                  })
                })()}

                <PaginationItem>
                  <PaginationNext
                    href="#"
                    disabled={!table.getCanNextPage()}
                    onClick={(e) => {
                      e.preventDefault()
                      table.nextPage()
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </div>
    </DataTablePinningContext.Provider>
  )
}

function DataTableSummary({
  children,
  className,
}: {
  children: React.ReactNode
  fixed?: boolean | "top" | "bottom"
  className?: string
}) {
  return (
    <TableFooter className={cn("sticky bottom-0 z-20 bg-[#f0fdfa] dark:bg-muted", className)}>
      {children}
    </TableFooter>
  )
}

function DataTableSummaryRow({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return <TableRow className={cn("hover:bg-transparent", className)}>{children}</TableRow>
}

function DataTableSummaryCell({
  children,
  index,
  align,
  colSpan,
  className,
}: {
  children?: React.ReactNode
  index?: number
  align?: "left" | "center" | "right"
  colSpan?: number
  className?: string
}) {
  const pinByIndex = React.useContext(DataTablePinningContext)
  const pin = typeof index === "number" ? pinByIndex.get(index) : undefined

  const pinStyle: React.CSSProperties | undefined = pin
    ? {
        position: "sticky",
        [pin.side]: pin.offset,
        width: pin.widthPx,
        minWidth: pin.widthPx,
        maxWidth: pin.widthPx,
        zIndex: 30,
      }
    : undefined

  return (
    <TableCell
      colSpan={colSpan}
      style={pinStyle}
      className={cn(
        "px-2.5 py-2 text-xs",
        pin && "bg-[#f0fdfa] dark:bg-muted",
        pin?.side === "left" && pin.isEdge && "shadow-[4px_0_8px_-4px_rgba(15,23,42,0.16)]",
        pin?.side === "right" && pin.isEdge && "shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.16)]",
        alignClass(align),
        className
      )}
    >
      {children}
    </TableCell>
  )
}

DataTableSummary.Row = DataTableSummaryRow
DataTableSummary.Cell = DataTableSummaryCell

export const DataTable = Object.assign(DataTableComponent, {
  Summary: DataTableSummary,
})
