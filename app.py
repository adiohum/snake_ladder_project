"""
Snake and Ladders - Flask Web Application
Production-quality implementation with AI opponents - FULLY UPDATED
Fixed turn system, correct snake/ladder positions
"""

from flask import Flask, render_template, jsonify, request, session
import random
import json
from typing import Dict, List, Optional, Tuple
from dataclasses import dataclass, asdict
from enum import Enum
import time

app = Flask(__name__)
app.secret_key = 'snake_ladders_secret_key_2024'


class Difficulty(Enum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


class PlayerType(Enum):
    HUMAN = "human"
    AI = "ai"


@dataclass
class Player:
    id: int
    name: str
    position: int
    player_type: str
    difficulty: Optional[str] = None
    color: str = "#3498db"

    def to_dict(self) -> dict:
        return asdict(self)


class SnakeAndLaddersGame:
    """Core game logic for Snake and Ladders"""
    
    # Snake positions: head -> tail (player slides down)
    # UPDATED as per user requirements
    SNAKES = {
        17: 7,
        54: 34,
        62: 19,
        87: 24,
        99: 78
    }
    
    # Ladder positions: bottom -> top (player climbs up)
    # UPDATED as per user requirements
    LADDERS = {
        4: 14,
        9: 31,
        28: 84
    }
    
    PLAYER_COLORS = [
        "#00c8ff",  # Neon Blue (Player 1)
        "#ff6b35",  # Neon Orange (Player 2)
        "#ff2d95",  # Neon Pink (Player 3)
        "#00ff88"   # Neon Green (Player 4)
    ]
    
    def __init__(self):
        self.players: List[Player] = []
        self.current_player_index: int = 0
        self.game_started: bool = False
        self.game_over: bool = False
        self.winner: Optional[Player] = None
        self.move_history: List[dict] = []
        self.last_dice_roll: int = 0
        self.max_players: int = 4
        self.turn_count: int = 0
        
    def initialize_game(self, player_configs: List[dict]) -> dict:
        """Initialize a new game with given player configurations"""
        self.players = []
        self.current_player_index = 0
        self.game_started = True
        self.game_over = False
        self.winner = None
        self.move_history = []
        self.last_dice_roll = 0
        self.turn_count = 0
        
        for i, config in enumerate(player_configs):
            player = Player(
                id=i,
                name=config.get('name', f'Player {i+1}'),
                position=0,
                player_type=config.get('type', 'human'),
                difficulty=config.get('difficulty', 'medium'),
                color=self.PLAYER_COLORS[i % len(self.PLAYER_COLORS)]
            )
            self.players.append(player)
        
        return self.get_game_state()
    
    def roll_dice(self) -> int:
        """Roll a six-sided dice"""
        self.last_dice_roll = random.randint(1, 6)
        return self.last_dice_roll
    
    def move_player(self, player_id: int, dice_value: int) -> dict:
        """Move a player based on dice roll and handle snakes/ladders"""
        player = self.players[player_id]
        old_position = player.position
        new_position = old_position + dice_value
        
        # Check if exact landing on 100 is needed
        if new_position > 100:
            return {
                'success': False,
                'message': f'{player.name} needs exact roll to reach 100!',
                'position_changed': False,
                'snake_hit': False,
                'ladder_hit': False,
                'old_position': old_position,
                'final_position': old_position
            }
        
        player.position = new_position
        
        # Check for snake
        snake_hit = False
        ladder_hit = False
        final_position = new_position
        snake_start = None
        ladder_start = None
        
        if new_position in self.SNAKES:
            final_position = self.SNAKES[new_position]
            player.position = final_position
            snake_hit = True
            snake_start = new_position
        
        # Check for ladder
        elif new_position in self.LADDERS:
            final_position = self.LADDERS[new_position]
            player.position = final_position
            ladder_hit = True
            ladder_start = new_position
        
        # Record move in history
        move_record = {
            'player_name': player.name,
            'player_id': player.id,
            'dice_roll': dice_value,
            'from_position': old_position,
            'to_position': new_position,
            'final_position': final_position,
            'snake_hit': snake_hit,
            'ladder_hit': ladder_hit,
            'snake_start': snake_start,
            'ladder_start': ladder_start,
            'timestamp': time.time()
        }
        self.move_history.append(move_record)
        
        # Check for win
        if player.position == 100:
            self.game_over = True
            self.winner = player
            return {
                'success': True,
                'message': f'{player.name} wins the game!',
                'position_changed': True,
                'snake_hit': snake_hit,
                'ladder_hit': ladder_hit,
                'old_position': old_position,
                'new_position': new_position,
                'final_position': final_position,
                'game_over': True,
                'winner': player.to_dict()
            }
        
        return {
            'success': True,
            'message': f'{player.name} moved from {old_position} to {final_position}',
            'position_changed': True,
            'snake_hit': snake_hit,
            'ladder_hit': ladder_hit,
            'old_position': old_position,
            'new_position': new_position,
            'final_position': final_position,
            'game_over': False
        }
    
    def next_turn(self) -> dict:
        """Move to the next player's turn - ONLY ONE TURN ADVANCE"""
        self.current_player_index = (self.current_player_index + 1) % len(self.players)
        self.turn_count += 1
        return {
            'current_player': self.players[self.current_player_index].to_dict(),
            'current_player_index': self.current_player_index,
            'turn_count': self.turn_count
        }
    
    def get_current_player(self) -> Player:
        """Get the current player"""
        return self.players[self.current_player_index]
    
    def get_game_state(self) -> dict:
        """Get the complete game state"""
        return {
            'players': [p.to_dict() for p in self.players],
            'current_player_index': self.current_player_index,
            'current_player': self.get_current_player().to_dict() if self.players else None,
            'game_started': self.game_started,
            'game_over': self.game_over,
            'winner': self.winner.to_dict() if self.winner else None,
            'snakes': self.SNAKES,
            'ladders': self.LADDERS,
            'move_history': self.move_history[-20:],
            'last_dice_roll': self.last_dice_roll,
            'turn_count': self.turn_count
        }
    
    def restart_game(self) -> dict:
        """Restart the game with same players"""
        for player in self.players:
            player.position = 0
        self.current_player_index = 0
        self.game_over = False
        self.winner = None
        self.move_history = []
        self.last_dice_roll = 0
        self.turn_count = 0
        return self.get_game_state()


class AIPlayer:
    """AI player with different difficulty levels - Enhanced behavior"""
    
    @staticmethod
    def get_difficulty_factor(difficulty: str) -> float:
        """Get the probability factor for making optimal moves"""
        factors = {
            'easy': 0.1,     # 10% chance of good decisions
            'medium': 0.4,   # 40% chance of good decisions
            'hard': 0.7      # 70% chance of good decisions
        }
        return factors.get(difficulty, 0.4)
    
    @staticmethod
    def analyze_move(position: int, game: SnakeAndLaddersGame) -> dict:
        """Analyze potential moves and return danger/opportunity info"""
        dangers = []  # Snake positions within dice range
        opportunities = []  # Ladder positions within dice range
        
        for dice in range(1, 7):
            target = position + dice
            if target in game.SNAKES:
                dangers.append({
                    'dice': dice,
                    'target': target,
                    'drop': target - game.SNAKES[target]
                })
            if target in game.LADDERS:
                opportunities.append({
                    'dice': dice,
                    'target': target,
                    'gain': game.LADDERS[target] - target
                })
        
        return {
            'dangers': dangers,
            'opportunities': opportunities
        }


# Global game instance
games: Dict[str, SnakeAndLaddersGame] = {}


def get_game_id():
    """Get or create a game ID for the session"""
    if 'game_id' not in session:
        session['game_id'] = f"game_{int(time.time() * 1000)}_{random.randint(1000, 9999)}"
    return session['game_id']


def get_game() -> SnakeAndLaddersGame:
    """Get the game instance for the current session"""
    game_id = get_game_id()
    if game_id not in games:
        games[game_id] = SnakeAndLaddersGame()
    return games[game_id]


# ==================== FLASK ROUTES ====================

@app.route('/')
def index():
    """Serve the main game page"""
    return render_template('index.html')


@app.route('/api/new_game', methods=['POST'])
def new_game():
    """Start a new game with specified players"""
    data = request.json
    player_configs = data.get('players', [])
    
    if len(player_configs) < 2 or len(player_configs) > 4:
        return jsonify({
            'success': False,
            'error': 'Number of players must be between 2 and 4'
        }), 400
    
    for config in player_configs:
        if 'name' not in config or not config['name'].strip():
            return jsonify({
                'success': False,
                'error': 'All players must have a name'
            }), 400
    
    game = get_game()
    state = game.initialize_game(player_configs)
    
    return jsonify({
        'success': True,
        'game_state': state
    })


@app.route('/api/roll_dice', methods=['POST'])
def roll_dice():
    """Roll dice for current player"""
    game = get_game()
    
    if not game.game_started:
        return jsonify({'success': False, 'error': 'Game not started'}), 400
    
    if game.game_over:
        return jsonify({'success': False, 'error': 'Game is over'}), 400
    
    current_player = game.get_current_player()
    
    dice_value = game.roll_dice()
    
    return jsonify({
        'success': True,
        'dice_value': dice_value,
        'player': current_player.to_dict()
    })


@app.route('/api/move_player', methods=['POST'])
def move_player():
    """Move the current player"""
    game = get_game()
    data = request.json
    dice_value = data.get('dice_value', game.last_dice_roll)
    
    if not game.game_started:
        return jsonify({'success': False, 'error': 'Game not started'}), 400
    
    if game.game_over:
        return jsonify({'success': False, 'error': 'Game is over'}), 400
    
    current_player = game.get_current_player()
    move_result = game.move_player(current_player.id, dice_value)
    
    return jsonify({
        'success': True,
        'move_result': move_result,
        'game_state': game.get_game_state()
    })


@app.route('/api/next_turn', methods=['POST'])
def next_turn():
    """Move to next player's turn - ONLY ONE TURN ADVANCE"""
    game = get_game()
    
    if not game.game_started:
        return jsonify({'success': False, 'error': 'Game not started'}), 400
    
    turn_result = game.next_turn()
    
    return jsonify({
        'success': True,
        'turn_result': turn_result,
        'game_state': game.get_game_state()
    })


@app.route('/api/ai_turn', methods=['POST'])
def ai_turn():
    """Execute AI player's turn - ONLY ONE ROLL AND MOVE, NO AUTO-ADVANCE"""
    game = get_game()
    
    if not game.game_started:
        return jsonify({'success': False, 'error': 'Game not started'}), 400
    
    if game.game_over:
        return jsonify({'success': False, 'error': 'Game is over'}), 400
    
    current_player = game.get_current_player()
    
    if current_player.player_type != 'ai':
        return jsonify({'success': False, 'error': 'Current player is not AI'}), 400
    
    # Roll dice ONCE
    dice_value = game.roll_dice()
    
    # Move player ONCE
    move_result = game.move_player(current_player.id, dice_value)
    
    # Return result WITHOUT auto-advancing turn
    # The frontend will handle calling next_turn
    return jsonify({
        'success': True,
        'dice_value': dice_value,
        'move_result': move_result,
        'player': current_player.to_dict(),
        'game_state': game.get_game_state()
    })


@app.route('/api/game_state', methods=['GET'])
def game_state():
    """Get current game state"""
    game = get_game()
    return jsonify({
        'success': True,
        'game_state': game.get_game_state()
    })


@app.route('/api/restart', methods=['POST'])
def restart():
    """Restart the current game"""
    game = get_game()
    state = game.restart_game()
    
    return jsonify({
        'success': True,
        'game_state': state
    })


@app.route('/api/snakes_ladders', methods=['GET'])
def get_snakes_ladders():
    """Get snake and ladder positions"""
    return jsonify({
        'success': True,
        'snakes': SnakeAndLaddersGame.SNAKES,
        'ladders': SnakeAndLaddersGame.LADDERS
    })


@app.route('/api/validate_setup', methods=['POST'])
def validate_setup():
    """Validate game setup before starting"""
    data = request.json
    player_configs = data.get('players', [])
    
    errors = []
    
    if len(player_configs) < 2:
        errors.append('At least 2 players are required')
    elif len(player_configs) > 4:
        errors.append('Maximum 4 players allowed')
    
    names = []
    for i, config in enumerate(player_configs):
        name = config.get('name', '').strip()
        if not name:
            errors.append(f'Player {i+1} must have a name')
        elif name in names:
            errors.append(f'Duplicate player name: {name}')
        else:
            names.append(name)
    
    return jsonify({
        'success': len(errors) == 0,
        'errors': errors
    })


# ==================== ERROR HANDLERS ====================

@app.errorhandler(404)
def not_found(error):
    return jsonify({'success': False, 'error': 'Not found'}), 404


@app.errorhandler(500)
def internal_error(error):
    return jsonify({'success': False, 'error': 'Internal server error'}), 500


# ==================== MAIN ====================

if __name__ == '__main__':
    print("=" * 50)
    print("Snake and Ladders - Flask Web Application")
    print("=" * 50)
    print("Starting server on http://localhost:5000")
    print("Press Ctrl+C to stop the server")
    print("=" * 50)
    app.run(debug=True, host='0.0.0.0', port=5000)
