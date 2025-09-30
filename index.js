import discord
from discord.ext import commands
import asyncio
import datetime
import json
import os
from collections import defaultdict

# Configuración del bot
intents = discord.Intents.default()
intents.message_content = True
bot = commands.Bot(command_prefix='/', intents=intents)

# Diccionarios para almacenar los datos
entradas_activas = {}
historial_fichajes = defaultdict(list)  # {user_id: [{"entrada": datetime, "salida": datetime, "duracion": timedelta}]}

# Archivo para persistencia de datos
ARCHIVO_DATOS = "fichajes_data.json"

def cargar_datos():
    """Carga los datos desde el archivo JSON"""
    if os.path.exists(ARCHIVO_DATOS):
        try:
            with open(ARCHIVO_DATOS, 'r', encoding='utf-8') as f:
                data = json.load(f)
                # Convertir strings de datetime a objetos datetime
                for user_id, fichajes in data.get('historial', {}).items():
                    for fichaje in fichajes:
                        fichaje['entrada'] = datetime.datetime.fromisoformat(fichaje['entrada'])
                        if fichaje['salida']:
                            fichaje['salida'] = datetime.datetime.fromisoformat(fichaje['salida'])
                        fichaje['duracion'] = datetime.timedelta(seconds=fichaje['duracion'])
                return data
        except:
            return {'historial': {}, 'entradas_activas': {}}
    return {'historial': {}, 'entradas_activas': {}}

def guardar_datos():
    """Guarda los datos en el archivo JSON"""
    data = {
        'historial': {},
        'entradas_activas': {}
    }
    
    # Convertir objetos datetime a strings para JSON
    for user_id, fichajes in historial_fichajes.items():
        data['historial'][str(user_id)] = []
        for fichaje in fichajes:
            fichaje_data = {
                'entrada': fichaje['entrada'].isoformat(),
                'salida': fichaje['salida'].isoformat() if fichaje['salida'] else None,
                'duracion': fichaje['duracion'].total_seconds()
            }
            data['historial'][str(user_id)].append(fichaje_data)
    
    # Guardar entradas activas
    for user_id, entrada_time in entradas_activas.items():
        data['entradas_activas'][str(user_id)] = entrada_time.isoformat()
    
    with open(ARCHIVO_DATOS, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def formatear_tiempo(segundos):
    """Formatea segundos a formato horas:minutos"""
    horas = int(segundos // 3600)
    minutos = int((segundos % 3600) // 60)
    return f"{horas}h {minutos}m"

def formatear_tiempo_detallado(segundos):
    """Formatea segundos a formato horas:minutos:segundos"""
    horas = int(segundos // 3600)
    minutos = int((segundos % 3600) // 60)
    segundos = int(segundos % 60)
    return f"{horas}h {minutos}m {segundos}s"

@bot.event
async def on_ready():
    """Evento cuando el bot se conecta"""
    print(f'Bot conectado como {bot.user.name}')
    # Cargar datos al iniciar
    datos = cargar_datos()
    
    # Cargar historial
    for user_id_str, fichajes in datos.get('historial', {}).items():
        user_id = int(user_id_str)
        historial_fichajes[user_id] = fichajes
    
    # Cargar entradas activas
    for user_id_str, entrada_time_str in datos.get('entradas_activas', {}).items():
        user_id = int(user_id_str)
        entradas_activas[user_id] = datetime.datetime.fromisoformat(entrada_time_str)

@bot.command()
async def entrada(ctx):
    """Registra la entrada de un staff"""
    user_id = ctx.author.id
    
    if user_id in entradas_activas:
        embed = discord.Embed(
            title="⚠️ ¡YA TIENES UNA ENTRADA ACTIVA!",
            description="No puedes registrar una nueva entrada sin cerrar la anterior.",
            color=0xFFA500
        )
        embed.add_field(
            name="Información",
            value=f"**Entrada anterior:** {entradas_activas[user_id].strftime('%H:%M:%S - %d/%m/%Y')}",
            inline=False
        )
        await ctx.send(embed=embed)
        return
    
    # Registrar entrada
    ahora = datetime.datetime.now()
    entradas_activas[user_id] = ahora
    
    # Crear embed de entrada
    embed = discord.Embed(
        title="🟢 ¡ENTRADA REGISTRADA EXITOSAMENTE!",
        color=0x00FF00,
        timestamp=ahora
    )
    embed.add_field(
        name="👤 Staff",
        value=f"@{ctx.author.display_name}",
        inline=True
    )
    embed.add_field(
        name="⏰ Hora de entrada",
        value=ahora.strftime('%H:%M:%S - %d/%m/%Y'),
        inline=True
    )
    embed.add_field(
        name="📊 Estado",
        value="Fichaje activo",
        inline=False
    )
    embed.set_footer(text="🎯 ¡Que tengas un excelente turno!")
    
    await ctx.send(embed=embed)
    guardar_datos()

@bot.command()
async def salida(ctx):
    """Registra la salida de un staff"""
    user_id = ctx.author.id
    
    if user_id not in entradas_activas:
        embed = discord.Embed(
            title="🔴 ¡ERROR DE SALIDA!",
            description="No tienes una entrada activa para registrar salida.",
            color=0xFF0000
        )
        embed.add_field(
            name="Solución",
            value="Usa `/entrada` para comenzar un nuevo fichaje.",
            inline=False
        )
        await ctx.send(embed=embed)
        return
    
    # Calcular tiempo trabajado
    entrada_time = entradas_activas[user_id]
    salida_time = datetime.datetime.now()
    tiempo_trabajado = salida_time - entrada_time
    
    # Registrar en historial
    historial_fichajes[user_id].append({
        'entrada': entrada_time,
        'salida': salida_time,
        'duracion': tiempo_trabajado
    })
    
    # Eliminar entrada activa
    del entradas_activas[user_id]
    
    # Crear embed de salida
    embed = discord.Embed(
        title="🔴 ¡SALIDA REGISTRADA EXITOSAMENTE!",
        color=0xFF0000,
        timestamp=salida_time
    )
    embed.add_field(
        name="👤 Staff",
        value=f"@{ctx.author.display_name}",
        inline=True
    )
    embed.add_field(
        name="⏰ Hora de salida",
        value=salida_time.strftime('%H:%M:%S - %d/%m/%Y'),
        inline=True
    )
    embed.add_field(
        name="⏱️ Tiempo trabajado",
        value=formatear_tiempo_detallado(tiempo_trabajado.total_seconds()),
        inline=False
    )
    
    await ctx.send(embed=embed)
    guardar_datos()

@bot.command()
async def mishoras(ctx):
    """Muestra las horas acumuladas del usuario"""
    user_id = ctx.author.id
    
    # Calcular estadísticas
    total_segundos = 0
    fichajes_completados = 0
    
    if user_id in historial_fichajes:
        for fichaje in historial_fichajes[user_id]:
            if fichaje['salida']:  # Solo contar fichajes completados
                total_segundos += fichaje['duracion'].total_seconds()
                fichajes_completados += 1
    
    # Determinar estado
    estado = "🟢 Fichaje activo" if user_id in entradas_activas else "🔴 Sin fichaje activo"
    
    # Crear embed de estadísticas
    embed = discord.Embed(
        title="⏰ Mis Horas de Fichaje",
        color=0x0099FF,
        timestamp=datetime.datetime.now()
    )
    
    embed.add_field(
        name="🕒 Tiempo Total",
        value=f"**{formatear_tiempo(total_segundos)}**",
        inline=True
    )
    
    embed.add_field(
        name="📊 Fichajes Completados",
        value=f"**{fichajes_completados}**",
        inline=True
    )
    
    embed.add_field(
        name="📈 Estado",
        value=f"**{estado}**",
        inline=False
    )
    
    # Mostrar último fichaje si hay historial
    if historial_fichajes.get(user_id):
        ultimo_fichaje = historial_fichajes[user_id][-1]
        if ultimo_fichaje['salida']:
            embed.add_field(
                name="🕐 Último fichaje",
                value=f"Entrada: {ultimo_fichaje['entrada'].strftime('%H:%M - %d/%m')}\n"
                      f"Salida: {ultimo_fichaje['salida'].strftime('%H:%M - %d/%m')}\n"
                      f"Duración: {formatear_tiempo_detallado(ultimo_fichaje['duracion'].total_seconds())}",
                inline=False
            )
    
    embed.set_footer(text=f"Solicitado por {ctx.author.display_name}")
    
    await ctx.send(embed=embed)

@bot.command()
async def ranking(ctx):
    """Muestra el ranking de horas trabajadas"""
    # Calcular horas por usuario
    ranking_data = []
    
    for user_id, fichajes in historial_fichajes.items():
        total_segundos = 0
        for fichaje in fichajes:
            if fichaje['salida']:
                total_segundos += fichaje['duracion'].total_seconds()
        
        if total_segundos > 0:
            try:
                user = await bot.fetch_user(user_id)
                ranking_data.append((user.display_name, total_segundos))
            except:
                ranking_data.append((f"Usuario {user_id}", total_segundos))
    
    # Ordenar por horas (descendente)
    ranking_data.sort(key=lambda x: x[1], reverse=True)
    
    # Crear embed del ranking
    embed = discord.Embed(
        title="🏆 Ranking de Horas Trabajadas",
        color=0xFFD700,
        timestamp=datetime.datetime.now()
    )
    
    if ranking_data:
        for i, (username, segundos) in enumerate(ranking_data[:10]):  # Top 10
            emoji = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"][i] if i < 10 else "📊"
            embed.add_field(
                name=f"{emoji} {username}",
                value=f"**{formatear_tiempo(segundos)}**",
                inline=False
            )
    else:
        embed.description = "📊 Aún no hay datos de fichajes para mostrar el ranking."
    
    await ctx.send(embed=embed)

@bot.command()
async def estado(ctx):
    """Muestra el estado actual del fichaje"""
    user_id = ctx.author.id
    
    embed = discord.Embed(
        title="📊 Estado de Fichaje Actual",
        color=0x0099FF,
        timestamp=datetime.datetime.now()
    )
    
    if user_id in entradas_activas:
        entrada_time = entradas_activas[user_id]
        tiempo_transcurrido = datetime.datetime.now() - entrada_time
        
        embed.add_field(
            name="🟢 Estado",
            value="**Fichaje activo**",
            inline=False
        )
        embed.add_field(
            name="⏰ Hora de entrada",
            value=entrada_time.strftime('%H:%M:%S - %d/%m/%Y'),
            inline=True
        )
        embed.add_field(
            name="⏱️ Tiempo transcurrido",
            value=formatear_tiempo_detallado(tiempo_transcurrido.total_seconds()),
            inline=True
        )
    else:
        embed.add_field(
            name="🔴 Estado",
            value="**Sin fichaje activo**",
            inline=False
        )
        embed.add_field(
            name="💡 Información",
            value="Usa `/entrada` para comenzar un nuevo turno.",
            inline=False
        )
    
    await ctx.send(embed=embed)

# Ejecutar el bot
if __name__ == "__main__":
    # Reemplaza 'MTQyMDYwOTUzMzA1ODc0NDM2MA.G6CMf9.IKGYbConecR-04dmUW1-jzOYgaC2cw2NU30AIo' con el token de tu bot
    bot.run('MTQyMDYwOTUzMzA1ODc0NDM2MA.G6CMf9.IKGYbConecR-04dmUW1-jzOYgaC2cw2NU30AIo')