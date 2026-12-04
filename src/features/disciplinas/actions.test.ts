import { criarEstadoExemplo } from '@/data/seed'
import { infoDisciplina } from '@/domain/selectors'
import { removerLink, restaurarLink, salvarLink } from './actions'

describe('links da disciplina', () => {
  const s = criarEstadoExemplo()
  const moodle = { id: 'l1', rotulo: 'Moodle', url: 'https://moodle.udesc.br/' }
  const drive = { id: 'l2', rotulo: 'Drive', url: 'https://drive.google.com/x' }
  const links = (st: typeof s) => infoDisciplina(st, 'MFO').links

  it('cria (id novo) e edita (mesmo id) sem mexer no resto da ficha nem em outras matérias', () => {
    const s2 = salvarLink('MFO', drive)(salvarLink('MFO', moodle)(s))
    expect(links(s2)).toEqual([moodle, drive])
    const s3 = salvarLink('MFO', { ...moodle, rotulo: 'Moodle da turma' })(s2)
    expect(links(s3).map((l) => l.rotulo)).toEqual(['Moodle da turma', 'Drive'])
    expect(infoDisciplina(s3, 'MFO').faltas).toBe(0)
    expect(s3.disciplinas.COM).toBeUndefined()
  })

  it('remove e restaura na mesma posição, sem duplicar', () => {
    const s2 = salvarLink('MFO', drive)(salvarLink('MFO', moodle)(s))
    const s3 = removerLink('MFO', 'l1')(s2)
    expect(links(s3)).toEqual([drive])
    const s4 = restaurarLink('MFO', moodle, 0)(s3)
    expect(links(s4)).toEqual([moodle, drive])
    expect(links(restaurarLink('MFO', moodle, 0)(s4))).toEqual([moodle, drive])
  })
})
