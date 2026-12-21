using Sensatez.Application.Validators;

namespace Sensatez.UnitTests.Validators;

public class DocumentValidatorTests
{
    [Theory]
    [InlineData("52998224725")] // Valid CPF
    [InlineData("11144477735")] // Valid CPF
    [InlineData("11222333000181")] // Valid CNPJ
    [InlineData("11444777000161")] // Valid CNPJ
    public void IsValidCpfOrCnpj_WithValidDocuments_ShouldReturnTrue(string document)
    {
        Assert.True(DocumentValidator.IsValidCpfOrCnpj(document));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("11111111111")] // Repeated CPF digits
    [InlineData("00000000000000")] // Repeated CNPJ digits
    [InlineData("52998224726")] // Invalid CPF check digit
    [InlineData("11222333000182")] // Invalid CNPJ check digit
    [InlineData("529.982.247-25")] // Formatted characters rejected
    [InlineData("1234567890")] // Wrong length (10)
    [InlineData("123456789012")] // Wrong length (12)
    public void IsValidCpfOrCnpj_WithInvalidDocuments_ShouldReturnFalse(string? document)
    {
        Assert.False(DocumentValidator.IsValidCpfOrCnpj(document));
    }
}
