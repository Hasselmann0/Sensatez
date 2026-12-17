namespace Sensatez.Application.Exceptions;

public class ExternalServiceUnavailableException(string message, Exception? innerException = null)
    : Exception(message, innerException);
