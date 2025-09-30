import discord
from discord.ext import commands
from discord import ui, ButtonStyle
import asyncio
import datetime

intents = discord.Intents.all()
intents.members = True
intents.message_content = True

bot = commands.Bot(command_prefix='!', intents=intents)

# ⚙️ CONFIGURACIÓN - REEMPLAZA CON TUS IDs
WELCOME_CHANNEL_ID = 1422051607830331514  # Ejemplo: ID del canal #bienvenidas
TICKET_CATEGORY_ID = 1422052907724836995  # Ejemplo: ID de categoría "TICKETS"
STAFF_ROLE_ID = 1422053028344893450     # Ejemplo: ID del rol "Staff"
LOG_CHANNEL_ID = 1422053979117846638      # Ejemplo: ID del canal #logs

# ... (el resto del código se mantiene igual)

class TicketView(ui.View):
    def __init__(self):
        super().__init__(timeout=None)
    
    @ui.select(
        placeholder="Selecciona Categoría",
        options=[
            discord.SelectOption(label="Soporte", value="soporte", description="Ticket relacionado con soporte", emoji="🛠️"),
            discord.SelectOption(label="Compra", value="compra", description="Ticket relacionado con compra", emoji="🛒"),
            discord.SelectOption(label="Recompensas", value="recompensas", description="Ticket relacionado con recompensas", emoji="🎁")
        ]
    )
    async def select_callback(self, interaction: discord.Interaction, select: ui.Select):
        category = select.values[0]
        await create_ticket(interaction, category)

async def create_ticket(interaction: discord.Interaction, category: str):
    guild = interaction.guild
    member = interaction.user
    
    # Nombres de categoría
    category_names = {
        "soporte": "🛠️-soporte",
        "compra": "🛒-compra", 
        "recompensas": "🎁-recompensas"
    }
    
    ticket_name = f"{category_names[category]}-{member.name}"
    
    # Buscar categoría de tickets
    ticket_category = discord.utils.get(guild.categories, id=TICKET_CATEGORY_ID)
    if not ticket_category:
        ticket_category = await guild.create_category("🎫 TICKETS")
    
    # Crear canal de ticket
    staff_role = guild.get_role(STAFF_ROLE_ID)
    overwrites = {
        guild.default_role: discord.PermissionOverwrite(view_channel=False),
        member: discord.PermissionOverwrite(view_channel=True, send_messages=True, read_messages=True),
        staff_role: discord.PermissionOverwrite(view_channel=True, send_messages=True, read_messages=True)
    }
    
    ticket_channel = await ticket_category.create_text_channel(
        name=ticket_name,
        overwrites=overwrites
    )
    
    # Embed del ticket
    embed = discord.Embed(
        title="🎫 Ticket Creado Exitosamente",
        description=f"**Categoría:** {category.title()}\n**Usuario:** {member.mention}",
        color=0x00ff00,
        timestamp=datetime.datetime.now()
    )
    embed.add_field(
        name="📋 Instrucciones", 
        value="Por favor, describe tu consulta en detalle. El equipo de staff te ayudará pronto.", 
        inline=False
    )
    embed.set_footer(text="Brr Shop - Sistema de Tickets")
    
    close_view = CloseTicketView()
    
    await ticket_channel.send(
        content=f"{member.mention} {staff_role.mention if staff_role else ''}",
        embed=embed, 
        view=close_view
    )
    await interaction.response.send_message(
        f"✅ **Ticket creado exitosamente!**\nVe a {ticket_channel.mention}", 
        ephemeral=True
    )
    
    # Log del ticket
    log_channel = guild.get_channel(LOG_CHANNEL_ID)
    if log_channel:
        log_embed = discord.Embed(
            title="📝 Nuevo Ticket Creado",
            color=0x3498db,
            timestamp=datetime.datetime.now()
        )
        log_embed.add_field(name="👤 Usuario", value=f"{member} ({member.id})", inline=True)
        log_embed.add_field(name="📂 Categoría", value=category.title(), inline=True)
        log_embed.add_field(name="🔗 Canal", value=ticket_channel.mention, inline=True)
        await log_channel.send(embed=log_embed)

class CloseTicketView(ui.View):
    def __init__(self):
        super().__init__(timeout=None)
    
    @ui.button(label="Cerrar Ticket", style=ButtonStyle.red, emoji="🔒")
    async def close_ticket(self, interaction: discord.Interaction, button: ui.Button):
        staff_role = interaction.guild.get_role(STAFF_ROLE_ID)
        if staff_role in interaction.user.roles:
            embed = discord.Embed(
                title="🔒 Cerrando Ticket",
                description="Este ticket se cerrará en 5 segundos...",
                color=0xff0000
            )
            await interaction.response.send_message(embed=embed)
            await asyncio.sleep(5)
            await interaction.channel.delete()
        else:
            embed = discord.Embed(
                title="❌ Permiso Denegado",
                description="Solo el staff puede cerrar tickets.",
                color=0xff0000
            )
            await interaction.response.send_message(embed=embed, ephemeral=True)

@bot.event
async def on_ready():
    print(f'✅ {bot.user} está conectado y listo!')
    print(f'🏠 Servidores: {len(bot.guilds)}')
    
    activity = discord.Activity(type=discord.ActivityType.watching, name="Brr Shop")
    await bot.change_presence(activity=activity)
    
    # Añadir vista persistente
    bot.add_view(TicketView())
    bot.add_view(CloseTicketView())
    print("✅ Vistas de tickets cargadas correctamente")

@bot.event
async def on_member_join(member):
    channel = bot.get_channel(WELCOME_CHANNEL_ID)
    if channel:
        # Embed de bienvenida mejorado
        embed = discord.Embed(
            title="🎉 ¡Bienvenido/a al servidor! 🎉",
            color=0x00ff00,
            timestamp=datetime.datetime.now()
        )
        
        embed.add_field(
            name="👋 Hola",
            value=f"{member.mention}",
            inline=False
        )
        
        embed.add_field(
            name="✨ Te damos la bienvenida",
            value="a **Brr Shop!**, nuestra increíble comunidad.\n\nEste es el lugar perfecto para disfrutar y conectar con nuestra gente. 🥳",
            inline=False
        )
        
        embed.add_field(
            name="📜 Reglas y Normas del Servidor",
            value="Recuerda revisarlas en <#1422071601851138058> para evitar problemas o sanciones en el futuro.",
            inline=False
        )
        
        embed.add_field(
            name="📢 ¿Tienes alguna duda o consulta?",
            value="Nuestro equipo de staff está disponible para ayudarte en lo que necesites.\nSi requieres asistencia, puedes abrir un ticket en <#1422052907724836995>.",
            inline=False
        )
        
        member_count = member.guild.member_count
        embed.add_field(
            name="👥 Miembros en la comunidad",
            value=f"Ahora somos **{member_count}** miembros en el servidor. 🎊",
            inline=False
        )
        
        embed.set_thumbnail(url=member.avatar.url if member.avatar else member.default_avatar.url)
        embed.set_footer(text="Brr Shop - Comunidad Oficial")
        
        await channel.send(embed=embed)

@bot.command()
@commands.has_permissions(administrator=True)
async def setup_tickets(ctx):
    """Comando para configurar el sistema de tickets"""
    embed = discord.Embed(
        title="🎫 SISTEMA DE AYUDA",
        description="¿Necesitas ayuda?",
        color=0x3498db
    )
    
    embed.add_field(
        name="🛠️ Asistencia Inmediata",
        value="Nuestro equipo está aquí para ayudarte. Si necesitas asistencia con algún problema o consulta, abre un ticket y nuestro equipo de soporte se pondrá en contacto contigo lo antes posible.",
        inline=False
    )
    
    embed.add_field(
        name="🎁 Soporte VIP",
        value="Si deseas recibir un soporte más personalizado y prioritario, te invitamos a adquirir nuestro paquete VIP. Con el acceso VIP, disfrutarás de atención exclusiva, tiempos de respuesta más rápidos y un trato aún más cercano y detallado a tus necesidades.",
        inline=False
    )
    
    embed.add_field(
        name="📂 Categorías Disponibles",
        value="» **🛠️ Soporte**: Ticket relacionado con soporte técnico\n» **🛒 Compra**: Ticket relacionado con compras\n» **🎁 Recompensas**: Ticket relacionado con recompensas a jugadores",
        inline=False
    )
    
    embed.set_footer(text="Derechos Reservados ©2025 | Brr Shop")
    
    await ctx.send(embed=embed, view=TicketView())
    await ctx.message.delete()

@bot.command()
@commands.has_permissions(administrator=True)
async def test_welcome(ctx):
    """Comando para probar la bienvenida"""
    await on_member_join(ctx.author)
    await ctx.send("✅ Mensaje de bienvenida probado!", delete_after=5)

@bot.command()
async def ping(ctx):
    """Verificar latencia del bot"""
    latency = round(bot.latency * 1000)
    embed = discord.Embed(
        title="🏓 Pong!",
        description=f"Latencia: **{latency}ms**",
        color=0x00ff00
    )
    await ctx.send(embed=embed)

# Manejo de errores
@bot.event
async def on_command_error(ctx, error):
    if isinstance(error, commands.MissingPermissions):
        embed = discord.Embed(
            title="❌ Permiso Denegado",
            description="No tienes permisos para ejecutar este comando.",
            color=0xff0000
        )
        await ctx.send(embed=embed)
    else:
        print(f"Error: {error}")

# Ejecutar el bot
if __name__ == "__main__":
    TOKEN = "MTQyMDYwOTUzMzA1ODc0NDM2MA.G6CMf9.IKGYbConecR-04dmUW1-jzOYgaC2cw2NU30AIo"
    
    if TOKEN:
        bot.run(TOKEN)
    else:
        print("❌ Error: Configura el token primero")