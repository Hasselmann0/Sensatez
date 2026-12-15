using Sensatez.Application.DTOs.Responses;

namespace Sensatez.Application.Services;

public static class InspectionRoomTemplates
{
    public static IReadOnlyList<RoomTemplateResponse> All { get; } =
    [
        new(
            "Facade",
            "Área externa, fachada e acesso",
            [
                "Paredes, muros e fachada",
                "Portões, grades e guarda-corpo",
                "Esquadrias e vidros",
                "Piso e área verde (jardim/calçada)",
                "Instalações elétricas (Padrão de entrada)"
            ]),
        new(
            "Garage",
            "Garagem",
            [
                "Piso e revestimentos",
                "Paredes e pintura",
                "Teto/forro",
                "Portas, janelas e esquadrias",
                "Tomadas, interruptores e iluminação"
            ]),
        new(
            "LivingRoom",
            "Sala de estar",
            [
                "Piso e rodapés",
                "Paredes e pintura",
                "Teto/forro",
                "Portas, janelas e esquadrias",
                "Tomadas, interruptores e iluminação",
                "Mobiliário/objetos"
            ]),
        new(
            "Kitchen",
            "Cozinha",
            [
                "Piso e rodapés",
                "Paredes e revestimentos",
                "Teto/forro",
                "Portas, janelas e esquadrias",
                "Louças, metais e instalações hidráulicas",
                "Tomadas, interruptores e iluminação",
                "Mobiliário/objetos"
            ]),
        new(
            "Bathroom",
            "Banheiro / Lavabo",
            [
                "Piso e rodapés",
                "Paredes e revestimentos",
                "Teto/forro",
                "Portas, janelas e esquadrias",
                "Louças, metais e instalações hidráulicas",
                "Tomadas, interruptores e iluminação",
                "Mobiliário/objetos"
            ]),
        new(
            "Bedroom",
            "Dormitório / Suíte",
            [
                "Piso e rodapés",
                "Paredes e pintura",
                "Teto/forro",
                "Portas, janelas e esquadrias",
                "Tomadas, interruptores e iluminação",
                "Mobiliário/objetos"
            ]),
        new(
            "LaundryGourmet",
            "Área gourmet / Lavanderia",
            [
                "Piso e rodapés",
                "Paredes e revestimentos",
                "Teto/forro",
                "Portas, janelas e esquadrias",
                "Louças, metais e instalações hidráulicas",
                "Tomadas, interruptores e iluminação",
                "Mobiliário/objetos"
            ]),
        new(
            "BackyardPool",
            "Área externa dos fundos / Piscina",
            [
                "Piso, escada e área verde",
                "Paredes, muros e muretas",
                "Teto/forro",
                "Instalações hidráulicas",
                "Abrigo de gás / equipamentos"
            ]),
        new(
            "StairsHall",
            "Escada e Circulação (Hall)",
            [
                "Piso, degraus e rodapés",
                "Paredes e pintura",
                "Teto/forro",
                "Portas, janelas e esquadrias",
                "Guarda-corpo e corrimão",
                "Tomadas, interruptores e iluminação"
            ]),
        new(
            "Custom",
            "Ambiente personalizado",
            [
                "Piso e rodapés",
                "Paredes e pintura",
                "Teto/forro",
                "Portas, janelas e esquadrias",
                "Tomadas, interruptores e iluminação"
            ])
    ];

    public static RoomTemplateResponse? GetByKey(string? key)
    {
        if (string.IsNullOrWhiteSpace(key))
        {
            return null;
        }

        return All.FirstOrDefault(t => string.Equals(t.Key, key.Trim(), StringComparison.OrdinalIgnoreCase));
    }
}
