import { fireEvent, within, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { perfilVacio } from '@/perfil/perfil'
import { Candado } from './Candado'
import { FormPerfil } from './FormPerfil'
import { Ingresar } from './Ingresar'

describe('Ingresar', () => {
  it('pide el código, después lo verifica con el mismo mail', async () => {
    const pedirCodigo = vi.fn().mockResolvedValue({ ok: true })
    const verificarCodigo = vi.fn().mockResolvedValue({ ok: true })
    render(<Ingresar pedirCodigo={pedirCodigo} verificarCodigo={verificarCodigo} />)

    fireEvent.change(screen.getByLabelText('Tu mail'), { target: { value: ' adulto@correo.com ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Mandarme el código' }))
    await screen.findByLabelText('Código del mail')
    expect(pedirCodigo).toHaveBeenCalledWith('adulto@correo.com')

    fireEvent.change(screen.getByLabelText('Código del mail'), { target: { value: '123 456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(verificarCodigo).toHaveBeenCalledWith('adulto@correo.com', '123456'))
  })

  it('no manda nada si el mail está incompleto y explica cómo seguir', () => {
    const pedirCodigo = vi.fn()
    render(<Ingresar pedirCodigo={pedirCodigo} verificarCodigo={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Tu mail'), { target: { value: 'adulto' } })
    fireEvent.click(screen.getByRole('button', { name: 'Mandarme el código' }))
    expect(pedirCodigo).not.toHaveBeenCalled()
    expect(screen.getByText(/mail completo/)).toBeInTheDocument()
    expect(screen.getByLabelText('Tu mail')).toHaveAttribute('aria-invalid', 'true')
  })

  it('muestra el mensaje de error que devuelve el servidor', async () => {
    const pedirCodigo = vi.fn().mockResolvedValue({ ok: false, mensaje: 'Ese mail no tiene cuenta.' })
    render(<Ingresar pedirCodigo={pedirCodigo} verificarCodigo={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Tu mail'), { target: { value: 'x@y.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Mandarme el código' }))
    expect(await screen.findByText('Ese mail no tiene cuenta.')).toBeInTheDocument()
  })
})

describe('Candado', () => {
  it('abre con la cuenta correcta', () => {
    const onAbrir = vi.fn()
    render(<Candado onAbrir={onAbrir} desafioInicial={{ a: 7, b: 13 }} />)
    fireEvent.change(screen.getByLabelText('¿Cuánto es 7 × 13?'), { target: { value: '91' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar al modo adulto' }))
    expect(onAbrir).toHaveBeenCalled()
  })

  it('con una respuesta incorrecta no abre y cambia la cuenta', () => {
    const onAbrir = vi.fn()
    render(<Candado onAbrir={onAbrir} desafioInicial={{ a: 7, b: 13 }} />)
    fireEvent.change(screen.getByLabelText('¿Cuánto es 7 × 13?'), { target: { value: '90' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar al modo adulto' }))
    expect(onAbrir).not.toHaveBeenCalled()
    expect(screen.getByText(/No es esa/)).toBeInTheDocument()
  })
})

describe('FormPerfil', () => {
  it('no guarda si faltan datos y marca los campos', () => {
    const onGuardar = vi.fn()
    render(<FormPerfil titulo="Perfil" textoGuardar="Crear perfil" inicial={perfilVacio()} onGuardar={onGuardar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Crear perfil' }))
    expect(onGuardar).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Apodo')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Fecha de nacimiento')).toHaveAttribute('aria-invalid', 'true')
  })

  it('guarda los datos cargados', async () => {
    const onGuardar = vi.fn()
    render(<FormPerfil titulo="Perfil" textoGuardar="Crear perfil" inicial={perfilVacio()} onGuardar={onGuardar} />)
    fireEvent.change(screen.getByLabelText('Apodo'), { target: { value: ' Lu ' } })
    fireEvent.change(screen.getByLabelText('Fecha de nacimiento'), { target: { value: '2016-05-01' } })
    fireEvent.change(screen.getByLabelText('Grado'), { target: { value: '4' } })
    fireEvent.click(within(screen.getByRole('group', { name: 'Leer' })).getByRole('radio', { name: /Básico/ }))
    fireEvent.click(screen.getByLabelText('animales'))
    fireEvent.click(screen.getByLabelText('Letra más grande'))
    fireEvent.click(screen.getByRole('button', { name: 'Crear perfil' }))

    await waitFor(() => expect(onGuardar).toHaveBeenCalled())
    const datos = onGuardar.mock.calls[0][0]
    expect(datos).toMatchObject({ apodo: 'Lu', fechaNacimiento: '2016-05-01', grado: 4, intereses: ['animales'] })
    expect(datos.niveles.leer).toBe('A1')
    expect(datos.preferencias.letraGrande).toBe(true)
  })
})
