import * as React from "react"
import dayjs from "dayjs"

import { cn } from "@/lib/utils"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"

export type NamePath = string | number | Array<string | number>

export interface FormRuleObject {
  required?: boolean
  message?: string
  min?: number
  max?: number
  len?: number
  pattern?: RegExp
  whitespace?: boolean
  type?: "string" | "number" | "boolean" | "array" | "email" | "url"
  validator?: (rule: FormRuleObject, value: any) => Promise<void> | void
}

export type FormRule =
  | FormRuleObject
  | ((form: Pick<FormInstance<any>, "getFieldValue" | "getFieldsValue">) => FormRuleObject)

export interface FormInstance<Values = any> {
  getFieldValue: (name: NamePath) => any
  getFieldsValue: () => Values
  setFieldValue: (name: NamePath, value: any) => void
  setFieldsValue: (values: Partial<Values> | Record<string, any>) => void
  resetFields: (fields?: NamePath[]) => void
  validateFields: (nameList?: NamePath[]) => Promise<Values>
  submit: () => void
  /** @internal */
  _internal: FormStoreInternal
}

interface RegisteredField {
  path: Array<string | number>
  getRules: () => FormRule[]
}

interface FormStoreInternal {
  getValues: () => Record<string, any>
  getError: (key: string) => string | undefined
  setInitialValues: (vals: Record<string, any> | undefined, init: boolean) => void
  setCallbacks: (cbs: {
    onFinish?: (values: any) => void
    onFinishFailed?: (errorInfo: any) => void
    onValuesChange?: (changedValues: any, allValues: any) => void
  }) => void
  subscribe: (listener: (prev: Record<string, any>, next: Record<string, any>) => void) => () => void
  registerField: (key: string, entry: RegisteredField) => () => void
  validateSingleField: (key: string) => Promise<string | undefined>
  setUserValue: (path: Array<string | number>, value: any) => void
}

function toPathArray(name: NamePath): Array<string | number> {
  return Array.isArray(name) ? name : [name]
}

function pathToKey(path: Array<string | number>): string {
  return path.map(String).join(".")
}

function isPlainObject(val: unknown): val is Record<string, any> {
  if (!val || typeof val !== "object") return false
  if (Array.isArray(val)) return false
  if (val instanceof Date || dayjs.isDayjs(val) || val instanceof RegExp) {
    return false
  }
  return Object.getPrototypeOf(val) === Object.prototype
}

function cloneShallowContainer(val: any): any {
  if (Array.isArray(val)) return [...val]
  if (isPlainObject(val)) return { ...val }
  return {}
}

function deepCloneFormValues<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map((item) => deepCloneFormValues(item)) as unknown as T
  }
  if (isPlainObject(obj)) {
    const copy: Record<string, any> = {}
    for (const k of Object.keys(obj)) {
      copy[k] = deepCloneFormValues(obj[k])
    }
    return copy as T
  }
  return obj
}

function getByPath(obj: any, path: Array<string | number>): any {
  let cur = obj
  for (const seg of path) {
    if (cur === null || cur === undefined) return undefined
    cur = cur[seg as any]
  }
  return cur
}

function setByPathImmutable(
  obj: Record<string, any>,
  path: Array<string | number>,
  value: any
): Record<string, any> {
  if (path.length === 0) return obj
  const root = { ...obj }
  let cur: any = root
  for (let i = 0; i < path.length - 1; i++) {
    const seg = path[i]
    const nextSeg = path[i + 1]
    const existing = cur[seg]
    if (existing === undefined || existing === null) {
      cur[seg] = typeof nextSeg === "number" ? [] : {}
    } else {
      cur[seg] = cloneShallowContainer(existing)
    }
    cur = cur[seg]
  }
  cur[path[path.length - 1]] = value
  return root
}

function mergeFieldsDeep(
  target: Record<string, any>,
  patch: Record<string, any>
): Record<string, any> {
  const next: Record<string, any> = { ...target }
  for (const key of Object.keys(patch)) {
    const incoming = patch[key]
    if (isPlainObject(incoming) && isPlainObject(next[key])) {
      next[key] = mergeFieldsDeep(next[key], incoming)
    } else {
      next[key] = deepCloneFormValues(incoming)
    }
  }
  return next
}

function isEmptyValue(val: any): boolean {
  if (val === undefined || val === null) return true
  if (typeof val === "string" && val.length === 0) return true
  if (Array.isArray(val) && val.length === 0) return true
  return false
}

async function evaluateRule(
  ruleObj: FormRuleObject,
  value: any
): Promise<string | undefined> {
  if (ruleObj.required) {
    if (
      isEmptyValue(value) ||
      (ruleObj.whitespace && typeof value === "string" && value.trim() === "")
    ) {
      return ruleObj.message || "Trường này là bắt buộc!"
    }
  } else if (ruleObj.whitespace && typeof value === "string" && value.length > 0 && value.trim() === "") {
    return ruleObj.message || "Không được chỉ chứa khoảng trắng!"
  }

  if (!isEmptyValue(value)) {
    if (ruleObj.type === "email" && typeof value === "string") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(value)) {
        return ruleObj.message || "Email không hợp lệ!"
      }
    }
    if (ruleObj.type === "url" && typeof value === "string") {
      try {
        new URL(value)
      } catch {
        return ruleObj.message || "Đường dẫn URL không hợp lệ!"
      }
    }
    if (ruleObj.pattern && typeof value === "string") {
      if (!ruleObj.pattern.test(value)) {
        return ruleObj.message || "Định dạng không hợp lệ!"
      }
    }
    if (ruleObj.len !== undefined) {
      const length =
        typeof value === "string" || Array.isArray(value)
          ? value.length
          : undefined
      if (length !== undefined && length !== ruleObj.len) {
        return ruleObj.message || `Độ dài phải đúng ${ruleObj.len} ký tự!`
      }
    }
    if (ruleObj.min !== undefined) {
      if (typeof value === "string" && value.length < ruleObj.min) {
        return ruleObj.message || `Tối thiểu ${ruleObj.min} ký tự!`
      }
      if (typeof value === "number" && value < ruleObj.min) {
        return ruleObj.message || `Giá trị tối thiểu là ${ruleObj.min}!`
      }
      if (Array.isArray(value) && value.length < ruleObj.min) {
        return ruleObj.message || `Chọn tối thiểu ${ruleObj.min} mục!`
      }
    }
    if (ruleObj.max !== undefined) {
      if (typeof value === "string" && value.length > ruleObj.max) {
        return ruleObj.message || `Tối đa ${ruleObj.max} ký tự!`
      }
      if (typeof value === "number" && value > ruleObj.max) {
        return ruleObj.message || `Giá trị tối đa là ${ruleObj.max}!`
      }
      if (Array.isArray(value) && value.length > ruleObj.max) {
        return ruleObj.message || `Chọn tối đa ${ruleObj.max} mục!`
      }
    }
  }

  if (ruleObj.validator) {
    try {
      await ruleObj.validator(ruleObj, value)
    } catch (err: any) {
      return err instanceof Error ? err.message : String(err || ruleObj.message || "Giá trị không hợp lệ!")
    }
  }

  return undefined
}

function createFormInstance<Values = any>(): FormInstance<Values> {
  let values: Record<string, any> = {}
  let initialValues: Record<string, any> = {}
  let initialized = false
  let errors = new Map<string, string>()
  const listeners = new Set<
    (prev: Record<string, any>, next: Record<string, any>) => void
  >()
  const fields = new Map<string, RegisteredField>()
  let callbacks: {
    onFinish?: (values: any) => void
    onFinishFailed?: (errorInfo: any) => void
    onValuesChange?: (changedValues: any, allValues: any) => void
  } = {}

  const notify = (prev: Record<string, any>) => {
    listeners.forEach((fn) => fn(prev, values))
  }

  const getFieldValue = (name: NamePath) => getByPath(values, toPathArray(name))
  const getFieldsValue = () => deepCloneFormValues(values) as Values

  const validateSingleField = async (key: string): Promise<string | undefined> => {
    const reg = fields.get(key)
    if (!reg) return undefined
    const rawRules = reg.getRules()
    if (!rawRules || rawRules.length === 0) {
      if (errors.has(key)) {
        errors.delete(key)
        notify(values)
      }
      return undefined
    }
    const val = getByPath(values, reg.path)
    for (const r of rawRules) {
      const ruleObj =
        typeof r === "function" ? r({ getFieldValue, getFieldsValue }) : r
      const errMsg = await evaluateRule(ruleObj, val)
      if (errMsg) {
        errors.set(key, errMsg)
        notify(values)
        return errMsg
      }
    }
    if (errors.has(key)) {
      errors.delete(key)
      notify(values)
    }
    return undefined
  }

  const setFieldValue = (name: NamePath, value: any) => {
    const prev = values
    const path = toPathArray(name)
    values = setByPathImmutable(values, path, value)
    const key = pathToKey(path)
    errors.delete(key)
    notify(prev)
  }

  const setUserValue = (path: Array<string | number>, value: any) => {
    const prev = values
    values = setByPathImmutable(values, path, value)
    const changed = setByPathImmutable({}, path, value)
    callbacks.onValuesChange?.(changed, deepCloneFormValues(values))
    notify(prev)
    const key = pathToKey(path)
    void validateSingleField(key)
  }

  const setFieldsValue = (patch: Partial<Values> | Record<string, any>) => {
    if (!patch) return
    const prev = values
    values = mergeFieldsDeep(values, patch as Record<string, any>)
    for (const k of Object.keys(patch)) {
      errors.delete(k)
    }
    notify(prev)
  }

  const resetFields = (nameList?: NamePath[]) => {
    const prev = values
    if (!nameList || nameList.length === 0) {
      values = deepCloneFormValues(initialValues)
      errors = new Map()
    } else {
      let next = { ...values }
      for (const n of nameList) {
        const path = toPathArray(n)
        const initVal = getByPath(initialValues, path)
        next = setByPathImmutable(next, path, deepCloneFormValues(initVal))
        errors.delete(pathToKey(path))
      }
      values = next
    }
    notify(prev)
  }

  const validateFields = async (nameList?: NamePath[]): Promise<Values> => {
    const targetKeys =
      nameList && nameList.length > 0
        ? new Set(nameList.map((n) => pathToKey(toPathArray(n))))
        : null

    const errorFields: Array<{ name: Array<string | number>; errors: string[] }> = []
    const entries = Array.from(fields.entries())

    for (const [key, reg] of entries) {
      if (targetKeys && !targetKeys.has(key)) continue
      const errMsg = await validateSingleField(key)
      if (errMsg) {
        errorFields.push({ name: reg.path, errors: [errMsg] })
      }
    }

    if (errorFields.length > 0) {
      const errorObj = {
        message: errorFields[0]?.errors[0] || "Validation failed",
        errorFields,
        values: deepCloneFormValues(values),
      }
      throw errorObj
    }

    return deepCloneFormValues(values) as Values
  }

  const submit = () => {
    validateFields()
      .then((validValues) => {
        callbacks.onFinish?.(validValues)
      })
      .catch((errInfo) => {
        callbacks.onFinishFailed?.(errInfo)
      })
  }

  return {
    getFieldValue,
    getFieldsValue,
    setFieldValue,
    setFieldsValue,
    resetFields,
    validateFields,
    submit,
    _internal: {
      getValues: () => values,
      getError: (key) => errors.get(key),
      setInitialValues: (vals, init) => {
        initialValues = vals ? deepCloneFormValues(vals) : {}
        if (init && !initialized) {
          initialized = true
          if (vals) {
            values = mergeFieldsDeep(initialValues, values)
          }
        }
      },
      setCallbacks: (cbs) => {
        callbacks = cbs
      },
      subscribe: (listener) => {
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      },
      registerField: (key, entry) => {
        fields.set(key, entry)
        return () => {
          fields.delete(key)
        }
      },
      validateSingleField,
      setUserValue,
    },
  }
}

function useForm<Values = any>(
  form?: FormInstance<Values>
): [FormInstance<Values>] {
  const ref = React.useRef<FormInstance<Values> | null>(null)
  if (!ref.current) {
    ref.current = form ?? createFormInstance<Values>()
  }
  return [form ?? ref.current]
}

const FormContext = React.createContext<FormInstance<any> | null>(null)
const FormListPrefixContext = React.createContext<Array<string | number>>([])

export interface FormProps<Values = any>
  extends Omit<React.ComponentProps<"form">, "onSubmit"> {
  form?: FormInstance<Values>
  initialValues?: Record<string, any>
  onFinish?: (values: Values) => void
  onFinishFailed?: (errorInfo: any) => void
  onValuesChange?: (changedValues: Partial<Values>, allValues: Values) => void
  layout?: "vertical" | "horizontal" | "inline"
}

function FormRoot<Values = any>({
  form: propForm,
  initialValues,
  onFinish,
  onFinishFailed,
  onValuesChange,
  layout = "vertical",
  className,
  children,
  ...props
}: FormProps<Values>) {
  const [form] = useForm<Values>(propForm)

  form._internal.setInitialValues(initialValues, true)
  form._internal.setCallbacks({ onFinish, onFinishFailed, onValuesChange })

  return (
    <FormContext.Provider value={form}>
      <form
        data-slot="form"
        data-layout={layout}
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          e.stopPropagation()
          form.submit()
        }}
        className={cn(
          layout === "inline" ? "flex flex-wrap items-end gap-3" : "flex flex-col gap-3",
          className
        )}
        {...props}
      >
        {children}
      </form>
    </FormContext.Provider>
  )
}

export interface FormItemProps {
  name?: NamePath
  label?: React.ReactNode
  rules?: FormRule[]
  dependencies?: NamePath[]
  valuePropName?: string
  initialValue?: any
  extra?: React.ReactNode
  help?: React.ReactNode
  hidden?: boolean
  noStyle?: boolean
  required?: boolean
  shouldUpdate?:
    | boolean
    | ((prevValues: Record<string, any>, nextValues: Record<string, any>) => boolean)
  className?: string
  style?: React.CSSProperties
  fieldKey?: number
  children?:
    | React.ReactNode
    | ((form: Pick<FormInstance<any>, "getFieldValue" | "getFieldsValue" | "setFieldValue" | "setFieldsValue">) => React.ReactNode)
}

function extractEventValue(arg: any, valuePropName: string): any {
  if (
    arg &&
    typeof arg === "object" &&
    "target" in arg &&
    arg.target !== null &&
    typeof arg.target === "object"
  ) {
    const target = arg.target as HTMLInputElement
    if (valuePropName === "checked" || target.type === "checkbox") {
      return target.checked
    }
    return target.value
  }
  return arg
}

function FormItem({
  name,
  label,
  rules,
  dependencies,
  valuePropName = "value",
  initialValue,
  extra,
  help,
  hidden = false,
  noStyle = false,
  required,
  shouldUpdate,
  className,
  style,
  children,
}: FormItemProps) {
  const form = React.useContext(FormContext)
  const listPrefix = React.useContext(FormListPrefixContext)
  const [, forceUpdate] = React.useReducer((c: number) => c + 1, 0)
  const generatedId = React.useId()

  const fullPath = React.useMemo(() => {
    if (name === undefined) return null
    return [...listPrefix, ...toPathArray(name)]
  }, [listPrefix, name])

  const fieldKey = fullPath ? pathToKey(fullPath) : null

  const rulesRef = React.useRef<FormRule[]>(rules ?? [])
  rulesRef.current = rules ?? []

  // Initialize field initialValue if current value is undefined
  React.useEffect(() => {
    if (!form || !fullPath || initialValue === undefined) return
    const cur = form.getFieldValue(fullPath)
    if (cur === undefined) {
      form.setFieldValue(fullPath, initialValue)
    }
  }, [form, fieldKey])

  // Register field for validation
  React.useEffect(() => {
    if (!form || !fullPath || !fieldKey || hidden) return
    return form._internal.registerField(fieldKey, {
      path: fullPath,
      getRules: () => rulesRef.current,
    })
  }, [form, fieldKey, hidden])

  // Re-validate when dependencies change
  const depKeys = React.useMemo(
    () => (dependencies ? dependencies.map((d) => pathToKey(toPathArray(d))) : []),
    [dependencies]
  )

  React.useEffect(() => {
    if (!form) return
    return form._internal.subscribe((prev, next) => {
      if (shouldUpdate) {
        if (typeof shouldUpdate === "function") {
          if (shouldUpdate(prev, next)) {
            forceUpdate()
          }
        } else {
          forceUpdate()
        }
        return
      }
      if (!fullPath || !fieldKey) return
      const prevVal = getByPath(prev, fullPath)
      const nextVal = getByPath(next, fullPath)
      let depChanged = false
      for (const dk of depKeys) {
        const dp = dk.split(".")
        if (getByPath(prev, dp) !== getByPath(next, dp)) {
          depChanged = true
          break
        }
      }
      if (depChanged && nextVal !== undefined) {
        void form._internal.validateSingleField(fieldKey)
      }
      forceUpdate()
    })
  }, [form, fieldKey, shouldUpdate, depKeys])

  if (typeof children === "function") {
    if (!form) return null
    const rendered = children({
      getFieldValue: form.getFieldValue,
      getFieldsValue: form.getFieldsValue,
      setFieldValue: form.setFieldValue,
      setFieldsValue: form.setFieldsValue,
    })
    if (noStyle) return <>{rendered}</>
    return (
      <div className={className} style={style}>
        {rendered}
      </div>
    )
  }

  const errorMessage =
    form && fieldKey ? form._internal.getError(fieldKey) : undefined
  const hasError = Boolean(errorMessage)

  const hasRequiredRule =
    required ??
    Boolean(
      rules?.some((r) =>
        typeof r === "object" ? Boolean(r.required) : false
      )
    )

  let controlNode: React.ReactNode = children
  if (form && fullPath && React.isValidElement(children)) {
    const childEl = children as React.ReactElement<any>
    const rawVal = form.getFieldValue(fullPath)
    const effectiveVal =
      rawVal !== undefined
        ? rawVal
        : initialValue !== undefined
        ? initialValue
        : valuePropName === "checked"
        ? false
        : ""

    const existingOnChange = childEl.props.onChange
    const controlId = childEl.props.id ?? generatedId

    controlNode = React.cloneElement(childEl, {
      id: controlId,
      [valuePropName]: effectiveVal,
      "aria-invalid": hasError || undefined,
      onChange: (...args: any[]) => {
        const extracted = extractEventValue(args[0], valuePropName)
        form._internal.setUserValue(fullPath, extracted)
        existingOnChange?.(...args)
      },
    })
  }

  if (hidden) {
    return <div className="hidden">{controlNode}</div>
  }

  if (noStyle) {
    return <>{controlNode}</>
  }

  const controlId =
    React.isValidElement(controlNode) && (controlNode.props as any)?.id
      ? (controlNode.props as any).id
      : generatedId

  return (
    <Field
      data-invalid={hasError || undefined}
      className={cn("gap-1.5", className)}
      style={style}
    >
      {label !== undefined && label !== null && (
        <FieldLabel htmlFor={controlId}>
          {label}
          {hasRequiredRule && (
            <span className="ml-0.5 text-destructive">*</span>
          )}
        </FieldLabel>
      )}
      {controlNode}
      {help !== undefined ? (
        <FieldDescription>{help}</FieldDescription>
      ) : extra !== undefined ? (
        <FieldDescription>{extra}</FieldDescription>
      ) : null}
      {errorMessage && <FieldError>{errorMessage}</FieldError>}
    </Field>
  )
}

export interface FormListFieldData {
  name: number
  key: number
  fieldKey?: number
}

export interface FormListOperations {
  add: (defaultValue?: any, insertIndex?: number) => void
  remove: (index: number | number[]) => void
}

export interface FormListProps {
  name: NamePath
  children: (
    fields: FormListFieldData[],
    operations: FormListOperations
  ) => React.ReactNode
}

function FormList({ name, children }: FormListProps) {
  const form = React.useContext(FormContext)
  const parentPrefix = React.useContext(FormListPrefixContext)
  const [, forceUpdate] = React.useReducer((c: number) => c + 1, 0)

  const listPath = React.useMemo(
    () => [...parentPrefix, ...toPathArray(name)],
    [parentPrefix, name]
  )

  const keyCounterRef = React.useRef(0)
  const keysRef = React.useRef<number[]>([])

  React.useEffect(() => {
    if (!form) return
    return form._internal.subscribe(() => {
      forceUpdate()
    })
  }, [form])

  if (!form) return null

  const rawList = form.getFieldValue(listPath)
  const items: any[] = Array.isArray(rawList) ? rawList : []

  while (keysRef.current.length < items.length) {
    keysRef.current.push(keyCounterRef.current++)
  }
  if (keysRef.current.length > items.length) {
    keysRef.current = keysRef.current.slice(0, items.length)
  }

  const fieldData: FormListFieldData[] = items.map((_, index) => ({
    name: index,
    key: keysRef.current[index],
    fieldKey: keysRef.current[index],
  }))

  const operations: FormListOperations = {
    add: (defaultValue?: any, insertIndex?: number) => {
      const cur: any[] = Array.isArray(form.getFieldValue(listPath))
        ? [...form.getFieldValue(listPath)]
        : []
      const newKey = keyCounterRef.current++
      if (
        insertIndex !== undefined &&
        insertIndex >= 0 &&
        insertIndex <= cur.length
      ) {
        cur.splice(insertIndex, 0, defaultValue ?? {})
        keysRef.current.splice(insertIndex, 0, newKey)
      } else {
        cur.push(defaultValue ?? {})
        keysRef.current.push(newKey)
      }
      form._internal.setUserValue(listPath, cur)
    },
    remove: (index: number | number[]) => {
      const toRemove = new Set(Array.isArray(index) ? index : [index])
      const cur: any[] = Array.isArray(form.getFieldValue(listPath))
        ? form.getFieldValue(listPath)
        : []
      const nextItems = cur.filter((_, idx) => !toRemove.has(idx))
      keysRef.current = keysRef.current.filter((_, idx) => !toRemove.has(idx))
      form._internal.setUserValue(listPath, nextItems)
    },
  }

  return (
    <FormListPrefixContext.Provider value={listPath}>
      {children(fieldData, operations)}
    </FormListPrefixContext.Provider>
  )
}

const Form = Object.assign(FormRoot, {
  Item: FormItem,
  List: FormList,
  useForm,
})

export { Form, FormItem, FormList, useForm }
