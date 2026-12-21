import { describe, expect, it } from 'vitest';
import { CepBrPipe } from './cep-br.pipe';
import { CpfCnpjPipe } from './cpf-cnpj.pipe';
import { PhoneBrPipe } from './phone-br.pipe';

describe('Formatting Pipes', () => {
  it('CpfCnpjPipe formats CPF, CNPJ, fallback, and empty values', () => {
    const pipe = new CpfCnpjPipe();
    expect(pipe.transform(null)).toBe('-');
    expect(pipe.transform('52998224725')).toBe('529.982.247-25');
    expect(pipe.transform('11222333000181')).toBe('11.222.333/0001-81');
    expect(pipe.transform('123')).toBe('123');
  });

  it('PhoneBrPipe formats 10-digit and 11-digit phones', () => {
    const pipe = new PhoneBrPipe();
    expect(pipe.transform('')).toBe('-');
    expect(pipe.transform('11991234567')).toBe('(11) 99123-4567');
    expect(pipe.transform('1132145678')).toBe('(11) 3214-5678');
  });

  it('CepBrPipe formats 8-digit CEP', () => {
    const pipe = new CepBrPipe();
    expect(pipe.transform(undefined)).toBe('-');
    expect(pipe.transform('01426001')).toBe('01426-001');
  });
});
