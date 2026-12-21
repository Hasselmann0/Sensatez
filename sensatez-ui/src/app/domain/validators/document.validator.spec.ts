import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { DocumentValidator } from './document.validator';

describe('DocumentValidator', () => {
  it('validates valid CPFs and CNPJs (formatted or raw)', () => {
    expect(DocumentValidator.isValidCpfOrCnpj('52998224725')).toBe(true);
    expect(DocumentValidator.isValidCpfOrCnpj('529.982.247-25')).toBe(true);
    expect(DocumentValidator.isValidCpfOrCnpj('11222333000181')).toBe(true);
    expect(DocumentValidator.isValidCpfOrCnpj('11.222.333/0001-81')).toBe(true);
  });

  it('rejects invalid CPFs, CNPJs, and repeated sequences', () => {
    expect(DocumentValidator.isValidCpfOrCnpj('11111111111')).toBe(false);
    expect(DocumentValidator.isValidCpfOrCnpj('00000000000000')).toBe(false);
    expect(DocumentValidator.isValidCpfOrCnpj('52998224726')).toBe(false);
    expect(DocumentValidator.isValidCpfOrCnpj('11222333000182')).toBe(false);
    expect(DocumentValidator.isValidCpfOrCnpj('12345')).toBe(false);
  });

  it('formats CPF, CNPJ, phone, and CEP correctly', () => {
    expect(DocumentValidator.formatCpfOrCnpj('52998224725')).toBe('529.982.247-25');
    expect(DocumentValidator.formatCpfOrCnpj('11222333000181')).toBe('11.222.333/0001-81');
    expect(DocumentValidator.formatPhoneBr('11991234567')).toBe('(11) 99123-4567');
    expect(DocumentValidator.formatPhoneBr('1132145678')).toBe('(11) 3214-5678');
    expect(DocumentValidator.formatCepBr('01426001')).toBe('01426-001');
  });

  it('returns Angular FormControl validation errors for invalid values', () => {
    const docValidator = DocumentValidator.cpfOrCnpjValidator();
    expect(docValidator(new FormControl(''))).toBeNull();
    expect(docValidator(new FormControl('52998224725'))).toBeNull();
    expect(docValidator(new FormControl('52998224799'))).toHaveProperty('invalidDocument');

    const phoneValidator = DocumentValidator.phoneBrOptionalValidator();
    expect(phoneValidator(new FormControl(''))).toBeNull();
    expect(phoneValidator(new FormControl('(11) 99123-4567'))).toBeNull();
    expect(phoneValidator(new FormControl('12345'))).toHaveProperty('invalidPhone');
  });
});
